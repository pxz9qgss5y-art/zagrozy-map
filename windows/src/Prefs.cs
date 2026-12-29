using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using Microsoft.Win32;

namespace Zagrozy
{
    /// <summary>Адреса карти й теки програми. Для перевірок можна вказати сервер на цьому ж комп'ютері: --server http://127.0.0.1:порт (іншу адресу програма не прийме).</summary>
    static class Sait
    {
        public static Uri Base = new Uri("https://zagrozy-map.onrender.com/");
        public static bool Test;
        public static string Roaming => Dir(Environment.SpecialFolder.ApplicationData);
        public static string Local => Dir(Environment.SpecialFolder.LocalApplicationData);
        static string Dir(Environment.SpecialFolder f)
        {
            string d = Path.Combine(Environment.GetFolderPath(f), Test ? "ZagrozyTest" : "Zagrozy");
            Directory.CreateDirectory(d);
            return d;
        }
        public static bool Ours(string url)
        {
            Uri u;
            return Uri.TryCreate(url, UriKind.Absolute, out u) && u.Scheme == Base.Scheme && u.Host == Base.Host && u.Port == Base.Port;
        }
        public static string Version => typeof(Sait).Assembly.GetName().Version.ToString(2);
    }

    /// <summary>Короткий журнал роботи (%LOCALAPPDATA%\Zagrozy\zhurnal.txt): коли був зв'язок і про що сповіщено. Нікуди не надсилається.</summary>
    static class Log
    {
        static readonly object L = new object();
        public static void Write(string s)
        {
            lock (L)
            {
                try
                {
                    string f = Path.Combine(Sait.Local, "zhurnal.txt");
                    var i = new FileInfo(f);
                    if (i.Exists && i.Length > 200000) { string old = f + ".1"; File.Delete(old); File.Move(f, old); }
                    File.AppendAllText(f, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff ", CultureInfo.InvariantCulture) + s.Replace('\n', ' ') + "\r\n", new UTF8Encoding(false));
                }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        }
    }

    /// <summary>Налаштування програми (%APPDATA%\Zagrozy\nalashtuvannia.json).</summary>
    sealed class Prefs
    {
        public bool On = true, All, Loud = true, Geo, Intro, Told;    // Told — уже пояснили, що після закриття вікна програма стежить далі
        public int Radius = 5;
        public string PlacesJson = "[]";
        public List<string> Hroms = new List<string>();                // громади, вибрані на карті для сповіщень; порожньо — не вибрано
        public bool Quiet; public int QuietFrom = 23, QuietTo = 7;     // «тихі години» зі сторінки карти
        public int X, Y, W, H; public bool Max;

        static string File_ => Path.Combine(Sait.Roaming, "nalashtuvannia.json");
        public static readonly int[] Radii = { 1, 2, 5, 10, 20 };

        public static Prefs Load()
        {
            var p = new Prefs();
            try
            {
                if (!File.Exists(File_)) return p;
                object o = Json.Parse(File.ReadAllText(File_, Encoding.UTF8));
                p.On = Json.Bool(o, "on", true); p.All = Json.Bool(o, "all", false); p.Loud = Json.Bool(o, "loud", true); p.Geo = Json.Bool(o, "geo", false);
                p.Intro = Json.Bool(o, "intro", false); p.Told = Json.Bool(o, "told", false);
                p.Radius = (int)Math.Max(1, Math.Min(100, Json.Num(o, "radius", 5)));
                p.PlacesJson = Json.Text(o, "places", "[]"); p.Hroms = Names(Json.Get(o, "hroms")) ?? p.Hroms;
                p.Quiet = Json.Bool(o, "quiet", false); p.QuietFrom = Hour(Json.Num(o, "qf", 23)); p.QuietTo = Hour(Json.Num(o, "qt", 7));
                p.X = (int)Json.Num(o, "x", 0); p.Y = (int)Json.Num(o, "y", 0); p.W = (int)Json.Num(o, "w", 0); p.H = (int)Json.Num(o, "h", 0); p.Max = Json.Bool(o, "max", false);
            }
            catch (Exception e) when (e is FormatException || e is IOException || e is UnauthorizedAccessException) { Log.Write("налаштування не прочитались: " + e.Message); }
            return p;
        }
        /// <summary>Перелік назв; null — це не перелік.</summary>
        static List<string> Names(object o) { return o is List<object> a ? a.OfType<string>().Where(x => x.Length > 0 && x.Length < 200).Distinct().Take(100).ToList() : null; }
        static int Hour(double x) { return (int)Math.Max(0, Math.Min(24, x)); }

        public void Save()
        {
            string b(bool v) => v ? "true" : "false";
            string s = "{\"on\":" + b(On) + ",\"all\":" + b(All) + ",\"loud\":" + b(Loud) + ",\"geo\":" + b(Geo) + ",\"radius\":" + Radius + ",\"intro\":" + b(Intro) + ",\"told\":" + b(Told)
                + ",\"quiet\":" + b(Quiet) + ",\"qf\":" + QuietFrom + ",\"qt\":" + QuietTo + ",\"x\":" + X + ",\"y\":" + Y + ",\"w\":" + W + ",\"h\":" + H + ",\"max\":" + b(Max) + ",\"places\":" + Json.Quote(PlacesJson) + ",\"hroms\":[" + string.Join(",", Hroms.Select(Json.Quote)) + "]}";
            try
            {
                string t = File_ + ".new";
                File.WriteAllText(t, s, new UTF8Encoding(false));
                if (File.Exists(File_)) File.Replace(t, File_, null); else File.Move(t, File_);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { Log.Write("налаштування не збереглись: " + e.Message); }
        }

        public List<Place> Places => Place.Parse(PlacesJson);
        public bool QuietNow => Quiet && Guard.InQuiet(QuietFrom, QuietTo, DateTime.Now.Hour);

        /// <summary>Дані зі сторінки карти: «Мої місця», «Тихі години» й вибрані громади. true — щось змінилось.</summary>
        public bool FromPage(object o)
        {
            string pl = Json.Text(o, "places", null);
            bool q = Json.Bool(o, "quiet", false); int f = Hour(Json.Num(o, "qf", 23)), t = Hour(Json.Num(o, "qt", 7));
            if (pl == null || pl.Length > 200000) return false;
            try { if (!(Json.Parse(pl) is List<object>)) return false; } catch (FormatException) { return false; }      // не список — лишаємо, що було
            List<string> hr = Names(Json.Get(o, "hroms")) ?? Hroms;                  // сторінка ще не сказала — лишаємо, що було
            if (pl == PlacesJson && q == Quiet && f == QuietFrom && t == QuietTo && hr.SequenceEqual(Hroms)) return false;
            Hroms = hr; PlacesJson = pl; Quiet = q; QuietFrom = f; QuietTo = t;
            Save();
            return true;
        }

        const string RUN = @"Software\Microsoft\Windows\CurrentVersion\Run", NAME = "Zagrozy";
        /// <summary>Запуск разом із Windows: вимкнено, доки людина сама не ввімкне.</summary>
        public static bool AutoStart
        {
            get { using (RegistryKey k = Registry.CurrentUser.OpenSubKey(RUN)) return k != null && k.GetValue(NAME) is string; }
            set
            {
                using (RegistryKey k = Registry.CurrentUser.CreateSubKey(RUN))
                    if (value) k.SetValue(NAME, "\"" + System.Windows.Forms.Application.ExecutablePath + "\" --tray"); else k.DeleteValue(NAME, false);
            }
        }
    }
}
