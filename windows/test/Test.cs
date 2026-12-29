using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;
using Zagrozy;
using Json = Zagrozy.Json;

static class T
{
    static int ok, bad;
    static void Is(string name, object got, object want) { if (Equals(got, want)) ok++; else { bad++; Console.WriteLine($"НІ  {name}: {got} замість {want}"); } }
    static string S(object o) => o switch
    {
        null => "null", bool b => b ? "true" : "false", double d => d.ToString("R", CultureInfo.InvariantCulture), string s => JsonSerializer.Serialize(s),
        List<object> l => "[" + string.Join(",", l.Select(S)) + "]", Dictionary<string, object> d => "{" + string.Join(",", d.Select(x => JsonSerializer.Serialize(x.Key) + ":" + S(x.Value))) + "}", _ => "?"
    };
    static string S(JsonElement e) => e.ValueKind switch
    {
        JsonValueKind.Null => "null", JsonValueKind.True => "true", JsonValueKind.False => "false", JsonValueKind.Number => e.GetDouble().ToString("R", CultureInfo.InvariantCulture), JsonValueKind.String => JsonSerializer.Serialize(e.GetString()),
        JsonValueKind.Array => "[" + string.Join(",", e.EnumerateArray().Select(S)) + "]", _ => "{" + string.Join(",", e.EnumerateObject().Select(x => JsonSerializer.Serialize(x.Name) + ":" + S(x.Value))) + "}"
    };
    static bool Throws(Action a) { try { a(); return false; } catch (FormatException) { return true; } }

    static Threat Th(string id, double lat, double lon, string type = "fpv") => new Threat { Id = id, Type = type, Label = "Марганець", Num = 7, Pts = new[] { new[] { lat, lon } } };
    static Threat End(string id) => new Threat { Id = id, Ended = true };

    static int Main(string[] args)
    {
        // порівняння з Near.java: рядки «me|місця|радіус|район|точки|вибрані громади через ;|громада загрози (- — невідома)» зі стандартного входу
        if (args.Length > 0 && args[0] == "near")
        {
            var c = CultureInfo.InvariantCulture; string l; double[] pt(string s) => s.Split(',').Select(x => double.Parse(x, c)).ToArray();
            while ((l = Console.ReadLine()) != null)
            {
                string[] f = l.Split('|');
                Hit h = Near.Decide(f[0] == "" ? null : pt(f[0]), f[1].Split(';', StringSplitOptions.RemoveEmptyEntries).Select((s, i) => { var q = pt(s); return new Place("м" + i, q[0], q[1], q[2]); }).ToList(), int.Parse(f[2]), Near.Wide(int.Parse(f[2]), f[3] == "1", f[5].Split(';', StringSplitOptions.RemoveEmptyEntries), f[6] == "-" ? null : f[6]), f[4].Split(';', StringSplitOptions.RemoveEmptyEntries).Select(pt).ToArray());
                Console.WriteLine(h == null ? "-" : h.Level + " " + h.Dist.ToString("0.000", c) + " " + (h.Place ?? "я"));
            }
            return 0;
        }
        // JSON
        foreach (string j in new[] { "[]", "{}", " [1, -2.5e3 ,\"а\\u0454\\n\\\"\\/\", true,false,null,{\"k\":[{}],\"x\":\"\"}] ", "\"😀\"", "{\"a\":{\"b\":[[],[1]]}}", "0" })
            Is("json " + j, S(Json.Parse(j)), S(JsonDocument.Parse(j).RootElement));
        foreach (string j in new[] { "", "[", "[1,]", "{\"a\"}", "\"", "nul", "[1] 2", "{a:1}", "[\"\\u12\"]", new string('[', 500) }) Is("json зламаний " + j, Throws(() => Json.Parse(j)), true);
        foreach (string s in new[] { "звичайний", "</script>&\"\\\n\u2028", "" }) Is("json лапки", JsonDocument.Parse(Json.Quote(s)).RootElement.GetString(), s);

        // справжній вигляд потоку для застосунків
        var l1 = Threat.ParseAll("[{\"id\":\"a1\",\"type\":\"drone\",\"count\":2,\"num\":12,\"t\":1798456620112,\"pts\":[{\"lat\":47.6,\"lon\":34.6},{\"lat\":47.64,\"lon\":34.63,\"label\":\"Марганець\"}]},{\"id\":\"b2\",\"status\":\"ended\"},{\"id\":\"c3\",\"type\":\"kab\",\"t\":1,\"pts\":[]},{\"нема\":1}]");
        Is("загроз", l1.Count, 3); Is("назва місця", l1[0].Label, "Марганець"); Is("кількість", l1[0].Count, 2); Is("номер", l1[0].Num, 12); Is("кінець", l1[1].Ended, true); Is("без точок", l1[2].Pts.Length, 0);

        DateTime t0 = new DateTime(2026, 12, 28, 12, 0, 0, DateTimeKind.Utc);
        var home = new List<Place> { new Place("Дім", 47.57, 34.40, 5) };
        // без місць і геолокації — про весь район
        var g = new Guard(); var r = new Guard.Rules();
        var st = g.Handle(l1, r, t0);
        Is("усе", st.New.Count, 2); Is("заголовок", st.New[0].Title, "Шахед ×2 на Нікопольщині"); Is("текст", st.New[0].Text, "№12 · Марганець"); Is("без місця", st.New[1].Text, "місце не назване"); Is("активних", g.Active, 2);
        Is("удруге мовчить", g.Handle(l1, r, t0).New.Count, 0);
        // коло місця: далеко — мовчить, ближче — поблизу, ще ближче — дуже близько, далі не повторює
        g = new Guard(); r = new Guard.Rules { Places = home };
        Is("далеко", g.Handle(new[] { Th("x", 47.70, 34.40) }, r, t0).New.Count, 0);
        Is("поблизу", g.Handle(new[] { Th("x", 47.60, 34.40) }, r, t0).New[0].Title, "FPV-дрон поблизу");
        Is("та сама", g.Handle(new[] { Th("x", 47.601, 34.40) }, r, t0).New.Count, 0);
        st = g.Handle(new[] { Th("x", 47.58, 34.40) }, r, t0);
        Is("дуже близько", st.New[0].Title, "FPV-дрон: дуже близько!"); Is("відстань", st.New[0].Text, "№7 · Марганець · ~1,1 км від місця «Дім»"); Is("найвищий", g.Top, 3);
        Is("відлетіла — не повторює", g.Handle(new[] { Th("x", 47.60, 34.40) }, r, t0).New.Count, 0);
        st = g.Handle(new[] { End("x") }, r, t0); Is("відбій", string.Join(",", st.Gone), "x"); Is("удруге відбою немає", g.Handle(new[] { End("x") }, r, t0).Gone.Count, 0); Is("після відбою", g.Top, 0);
        Is("той самий номер знову", g.Handle(new[] { Th("x", 47.58, 34.40) }, r, t0).New.Count, 1);
        // про весь район, але біля місця — з відстанню
        g = new Guard(); st = g.Handle(new[] { Th("x", 47.70, 34.40), Th("y", 47.58, 34.40) }, new Guard.Rules { Places = home, All = true }, t0);
        Is("район і поруч", string.Join(",", st.New.Select(a => a.Hit.Level)), "1,3");
        // тихі години: лише дуже близько; після них — про те, що ще летить
        g = new Guard(); r = new Guard.Rules { Places = home, Quiet = true };
        Is("тихо", g.Handle(new[] { Th("x", 47.60, 34.40) }, r, t0).New.Count, 0); Is("тихо, та близько", g.Handle(new[] { Th("z", 47.58, 34.40) }, r, t0).New.Count, 1);
        r.Quiet = false; Is("після тихих", string.Join(",", g.Handle(new[] { Th("x", 47.60, 34.40), Th("z", 47.58, 34.40) }, r, t0).New.Select(a => a.Threat.Id)), "x");
        // комп'ютер шукає місце — чекаємо; не знайшов — про весь район
        g = new Guard(); Is("чекає місця", g.Handle(new[] { Th("x", 47.6, 34.4) }, new Guard.Rules { WaitingLoc = true }, t0).New.Count, 0); Is("не дочекався", g.Handle(new[] { Th("x", 47.6, 34.4) }, new Guard.Rules(), t0).New.Count, 1);
        Is("від вас", g.Handle(new[] { Th("q", 47.6, 34.4) }, new Guard.Rules { Me = new[] { 47.6, 34.43 } }, t0).New[0].Text, "№7 · Марганець · ~2,2 км від вас");
        // ціль зникла без «кінця» (сервер перезапустився й дав інші номери): прибираємо за 3 хвилини, коротку порожнечу перечікуємо
        g = new Guard(); r = new Guard.Rules { Places = home }; g.Handle(new[] { Th("x", 47.58, 34.4) }, r, t0);
        Is("порожній перелік", g.Handle(new Threat[0], r, t0.AddSeconds(5)).Gone.Count, 0); Is("повернулась", g.Handle(new[] { Th("x", 47.58, 34.4) }, r, t0.AddSeconds(20)).New.Count, 0); Is("не зникла", g.Sweep(t0.AddMinutes(10)).Count, 0);
        g.Handle(new Threat[0], r, t0.AddMinutes(11)); Is("ще ні", g.Sweep(t0.AddMinutes(13)).Count, 0); Is("прибрано", string.Join(",", g.Sweep(t0.AddMinutes(14.1))), "x"); Is("раз", g.Sweep(t0.AddMinutes(15)).Count, 0);
        g = new Guard(); g.Handle(new[] { Th("x", 47.58, 34.4) }, r, t0); g.Handle(new Threat[0], r, t0.AddSeconds(5)); g.LinkLost(); Is("без зв'язку не відлічуємо", g.Sweep(t0.AddMinutes(30)).Count, 0); Is("три години", g.Sweep(t0.AddHours(3.1)).Count, 1);
        // громади: вибрані — про все в них, про інші мовчить, біля свого місця попереджає завжди; сервер не сказав громаду — сповіщає
        Threat H(string id, double lat, string h) { Threat x = Th(id, lat, 34.40); x.Hrom = h; return x; }
        const string NV = "Нововоронцовська СТГ", NK = "Нікопольська МТГ";
        g = new Guard(); r = new Guard.Rules { Places = home, Hroms = new List<string> { NV } };
        st = g.Handle(new[] { H("своя", 47.90, NV), H("чужа", 47.91, NK), H("поза", 47.92, ""), H("невідомо", 47.93, null), H("поруч", 47.60, NK), H("впритул", 47.58, NK) }, r, t0);
        Is("вибрана громада", string.Join(",", st.New.Select(a => a.Threat.Id + a.Hit.Level)), "своя1,невідомо1,поруч2,впритул3"); Is("громада в заголовку", st.New[0].Title, "FPV-дрон · " + NV); Is("громади немає", st.New[1].Title, "FPV-дрон на Нікопольщині");
        Is("залетіла у вибрану", string.Join(",", g.Handle(new[] { H("чужа", 47.905, NV) }, r, t0).New.Select(a => a.Threat.Id)), "чужа");
        g = new Guard(); Is("вибір діє й без своїх місць", string.Join(",", g.Handle(new[] { H("а", 47.9, NV), H("б", 47.9, NK) }, new Guard.Rules { Hroms = new List<string> { NV } }, t0).New.Select(a => a.Threat.Id)), "а");
        g = new Guard(); Is("вибір вужчий за «про всі»", string.Join(",", g.Handle(new[] { H("а", 47.9, NV), H("б", 47.9, NK) }, new Guard.Rules { All = true, Places = home, Hroms = new List<string> { NV } }, t0).New.Select(a => a.Threat.Id)), "а");
        g = new Guard(); Is("не вибрано — як раніше", string.Join(",", g.Handle(new[] { H("а", 47.9, NV), H("б", 47.6, NK) }, new Guard.Rules { Places = home }, t0).New.Select(a => a.Threat.Id)), "б");
        g = new Guard(); Is("тихі години сильніші", g.Handle(new[] { H("а", 47.9, NV) }, new Guard.Rules { Quiet = true, Hroms = new List<string> { NV } }, t0).New.Count, 0);
        var l2 = Threat.ParseAll("[{\"id\":\"a\",\"h\":\"" + NV + "\",\"pts\":[]},{\"id\":\"b\",\"h\":\"\"},{\"id\":\"c\"},{\"id\":\"d\",\"h\":null}]"); Is("громада з потоку", string.Join("|", l2.Select(x => x.Hrom ?? "null")), NV + "||null|null");
        // тихі години через північ
        Is("23–7 о 2", Guard.InQuiet(23, 7, 2), true); Is("23–7 о 12", Guard.InQuiet(23, 7, 12), false); Is("23–7 о 7", Guard.InQuiet(23, 7, 7), false); Is("1–5 о 3", Guard.InQuiet(1, 5, 3), true); Is("5–5", Guard.InQuiet(5, 5, 5), false);
        // місця зі сторінки
        Is("місця", string.Join(";", Place.Parse("[{\"n\":\"Дім\",\"lat\":47.5,\"lon\":34.4,\"r\":3},{\"lat\":999,\"lon\":1},{\"n\":\"Б\",\"lat\":\"47.1\",\"lon\":34,\"r\":0}]").Select(p => p.Name + p.Km)), "Дім3;Б3"); Is("місця зламані", Place.Parse("ой").Count, 0);
        Console.WriteLine($"так: {ok}, ні: {bad}");
        return bad == 0 ? 0 : 1;
    }
}
