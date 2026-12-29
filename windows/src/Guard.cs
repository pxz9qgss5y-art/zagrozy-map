using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Zagrozy
{
    /// <summary>Одна загроза з потоку сервера (короткий вигляд для застосунків, potik.js → app()).</summary>
    public sealed class Threat
    {
        public string Id = "", Type = "", Label;
        public string Hrom;                                     // громада, де загроза зараз: "" — поза громадами карти, null — сервер не сказав
        public bool Ended; public int Count = 1; public int? Num; public double T;
        public double[][] Pts = new double[0][];

        public static List<Threat> ParseAll(string json)
        {
            var r = new List<Threat>();
            if (!(Json.Parse(json) is List<object> a)) throw new FormatException("не список");
            foreach (object o in a)
            {
                string id = Json.Text(o, "id");
                if (id == "") continue;
                var t = new Threat { Id = id, Ended = Json.Text(o, "status") == "ended", Type = Json.Text(o, "type"), Count = (int)Math.Max(1, Math.Min(999, Json.Num(o, "count", 1))), T = Json.Num(o, "t", 0), Hrom = Json.Text(o, "h", null) };
                double num = Json.Num(o, "num", double.NaN);
                if (!double.IsNaN(num)) t.Num = (int)num;
                if (Json.Get(o, "pts") is List<object> p)
                {
                    var q = new List<double[]>();
                    foreach (object x in p.Skip(Math.Max(0, p.Count - 3)))          // останні три точки маршруту
                    {
                        double la = Json.Num(x, "lat", double.NaN), lo = Json.Num(x, "lon", double.NaN);
                        if (!double.IsNaN(la) && !double.IsNaN(lo)) q.Add(new[] { la, lo });
                    }
                    t.Pts = q.ToArray();
                    if (p.Count > 0) t.Label = Json.Text(p[p.Count - 1], "label", null);
                }
                r.Add(t);
            }
            return r;
        }
    }

    public sealed class Alert
    {
        public Threat Threat; public Hit Hit; public string Title, Text;
    }

    /// <summary>Про що сповістити і які сповіщення прибрати. Без вікон і мережі — щоб логіку можна було перевірити окремо.</summary>
    public sealed class Guard
    {
        public sealed class Rules
        {
            public bool All;                                    // про всю Нікопольщину
            public int Radius = 5;                              // км від комп'ютера, коли відоме його місце
            public double[] Me;                                 // місце комп'ютера, якщо дозволено й достатньо точне
            public bool WaitingLoc;                             // Windows ще визначає місце
            public List<Place> Places = new List<Place>();
            public List<string> Hroms = new List<string>();     // громади, вибрані на карті; порожньо — не вибрано
            public bool Quiet;                                  // зараз «тихі години» з карти: лише «дуже близько»
        }

        public sealed class Step
        {
            public readonly List<Alert> New = new List<Alert>();
            public readonly List<string> Gone = new List<string>();
        }

        static readonly TimeSpan Forget = TimeSpan.FromHours(3), Missing = TimeSpan.FromMinutes(3);
        readonly Dictionary<string, int> told = new Dictionary<string, int>();          // id загрози → рівень, про який уже сповістили
        readonly Dictionary<string, DateTime> seen = new Dictionary<string, DateTime>(), lost = new Dictionary<string, DateTime>();
        HashSet<string> shown = new HashSet<string>(), now_ = new HashSet<string>();
        public int Active { get; private set; }
        /// <summary>Найвищий рівень серед активних загроз, про які сповіщено: 0 — нічого поруч.</summary>
        public int Top { get { int m = 0; foreach (string id in shown) { int l; if (now_.Contains(id) && told.TryGetValue(id, out l) && l > m) m = l; } return m; } }

        /// <summary>Чи нема від чого рахувати відстань: тоді краще сповістити про весь район, ніж мовчати.</summary>
        public static bool Nowhere(Rules r) { return r.Me == null && r.Places.Count == 0 && !r.WaitingLoc; }

        public Step Handle(IEnumerable<Threat> list, Rules r, DateTime now)
        {
            var step = new Step();
            bool area = r.All || Nowhere(r);
            var act = new HashSet<string>(); var ended = new HashSet<string>();
            foreach (Threat t in list)
            {
                if (t.Ended) { ended.Add(t.Id); continue; }
                act.Add(t.Id); seen[t.Id] = now; lost.Remove(t.Id);
                Hit h = Near.Decide(r.Me, r.Places, r.Radius, Near.Wide(r.Radius, area, r.Hroms, t.Hrom), t.Pts);
                if (h == null || r.Quiet && h.Level < Near.VERY) continue;
                int old;
                if (told.TryGetValue(t.Id, out old) && old >= h.Level) continue;
                told[t.Id] = h.Level; shown.Add(t.Id);
                step.New.Add(new Alert { Threat = t, Hit = h, Title = Title(t, h), Text = Text(t, h) });
            }
            now_ = act; Active = act.Count;
            foreach (string id in ended) { told.Remove(id); lost.Remove(id); if (shown.Remove(id)) step.Gone.Add(id); }      // відбій
            foreach (string id in shown) if (!act.Contains(id) && !lost.ContainsKey(id)) lost[id] = now;                    // зникла без «кінця» (сервер перезапустився) — чекаємо трохи
            step.Gone.AddRange(Sweep(now));
            return step;
        }

        /// <summary>Прибирає сповіщення про загрози, яких у свіжих переліках немає вже кілька хвилин.</summary>
        public List<string> Sweep(DateTime now)
        {
            var gone = lost.Where(x => now - x.Value >= Missing).Select(x => x.Key).ToList();
            foreach (string id in gone) { lost.Remove(id); shown.Remove(id); }
            foreach (string id in seen.Where(x => now - x.Value > Forget).Select(x => x.Key).ToList()) { seen.Remove(id); told.Remove(id); if (shown.Remove(id)) gone.Add(id); lost.Remove(id); }
            return gone;
        }

        /// <summary>Немає зв'язку: застарілий перелік не відлічуємо як «зникло».</summary>
        public void LinkLost() { lost.Clear(); }

        public static string TypeName(string t)
        {
            switch (t)
            {
                case "fpv": return "FPV-дрон";
                case "molniya": return "Молнія";
                case "lancet": return "Ланцет";
                case "drone": return "Шахед";
                case "orlan": return "Орлан";
                case "zala": return "ZALA";
                case "supercam": return "Supercam";
                case "mavic": return "Мавік";
                case "uav": return "Невизначений БпЛА";
                case "recon": return "Розвідник";
                case "missile": return "Ракета";
                case "kab": return "КАБ";
                case "arty": return "Обстріл";
                default: return "Загроза";
            }
        }

        public static string Km(double m) { return "~" + (m / 1000).ToString("0.0", CultureInfo.GetCultureInfo("uk-UA")) + " км"; }

        public static string Title(Threat t, Hit h)
        {
            return TypeName(t.Type) + (t.Count > 1 ? " ×" + t.Count : "") + (h.Level == Near.VERY ? ": дуже близько!" : h.Level == Near.CLOSE ? " поблизу" : Where(t.Hrom));
        }
        /// <summary>Кінець заголовка, коли до своїх місць далеко: назва громади, якщо сервер її сказав.</summary>
        static string Where(string hrom) { return hrom == null ? " на Нікопольщині" : hrom == "" ? " на карті" : " · " + hrom; }

        public static string Text(Threat t, Hit h)
        {
            string s = string.IsNullOrEmpty(t.Label) ? "місце не назване" : t.Label;
            if (h.Dist >= 0) s += " · " + Km(h.Dist) + " від " + (h.Place == null ? "вас" : "місця «" + h.Place + "»");
            return t.Num.HasValue ? "№" + t.Num + " · " + s : s;
        }

        /// <summary>«Тихі години» карти: від і до — години доби, проміжок може переходити через північ.</summary>
        public static bool InQuiet(int from, int to, int hour) { return from > to ? hour >= from || hour < to : hour >= from && hour < to; }
    }
}
