using System;
using System.Collections.Generic;

namespace Zagrozy
{
    public sealed class Place
    {
        public readonly string Name; public readonly double Lat, Lon, Km;
        public Place(string name, double lat, double lon, double km) { Name = name; Lat = lat; Lon = lon; Km = km; }

        /// <summary>«Мої місця» зі сторінки карти: [{n, lat, lon, r}].</summary>
        public static List<Place> Parse(string json)
        {
            var r = new List<Place>();
            try
            {
                if (Json.Parse(json) is List<object> a)
                    foreach (object o in a)
                    {
                        double lat = Json.Num(o, "lat", double.NaN), lon = Json.Num(o, "lon", double.NaN), km = Json.Num(o, "r", 3);
                        if (double.IsNaN(lat) || double.IsNaN(lon) || Math.Abs(lat) > 90 || Math.Abs(lon) > 180) continue;
                        r.Add(new Place(Json.Text(o, "n", "Місце"), lat, lon, km > 0 ? Math.Min(km, 100) : 3));
                    }
            }
            catch (FormatException) { }
            return r;
        }
    }

    public sealed class Hit
    {
        public readonly int Level; public readonly double Dist; public readonly string Place;      // Place == null — відстань від самого комп'ютера; Dist < 0 — рахувати нема від чого
        public Hit(int level, double dist, string place) { Level = level; Dist = dist; Place = place; }
    }

    /// <summary>Чи сповіщати про загрозу і від чого рахувати відстань. Те саме правило, що й у застосунку Android (Near.java).</summary>
    public static class Near
    {
        public const int AREA = 1, CLOSE = 2, VERY = 3;      // у районі · у радіусі · дуже близько (до 2 км)

        /// <summary>
        /// Чи сповіщати про загрозу, хоч би як далеко вона була. Вибрано громади — лише про загрози в них;
        /// сервер не сказав, де загроза (hrom == null), — сповіщаємо: зайве сповіщення краще за пропущене. Те саме правило в Near.java.
        /// </summary>
        /// <param name="hrom">громада, де загроза зараз; "" — поза громадами карти</param>
        public static bool Wide(int radius, bool area, ICollection<string> chosen, string hrom)
        {
            return chosen.Count == 0 ? radius == 0 || area : hrom == null || chosen.Contains(hrom);
        }

        /// <param name="me">{широта, довгота} або null, якщо геолокації немає</param>
        /// <param name="radius">радіус навколо комп'ютера в км</param>
        /// <param name="all">сповіщати, хоч би як далеко (див. Wide)</param>
        /// <param name="pts">останні точки загрози; порожньо — місце не назване</param>
        /// <returns>null, якщо сповіщати не треба</returns>
        public static Hit Decide(double[] me, IList<Place> places, int radius, bool all, double[][] pts)
        {
            Hit best = null;
            if (me != null) best = Better(best, One(null, Dist(me[0], me[1], pts), radius * 1000.0, all));
            foreach (Place p in places) best = Better(best, One(p.Name, Dist(p.Lat, p.Lon, pts), p.Km * 1000, all));
            if (best == null && all) best = new Hit(AREA, -1, null);
            return best;
        }

        static Hit One(string place, double d, double r, bool all)
        {
            if (d < 0) return null;
            if (d <= (r > 0 ? Math.Min(2000, r) : 2000)) return new Hit(VERY, d, place);
            if (d <= r) return new Hit(CLOSE, d, place);
            return all ? new Hit(AREA, d, place) : null;
        }

        static Hit Better(Hit a, Hit b)
        {
            if (a == null) return b;
            if (b == null) return a;
            return b.Level > a.Level || b.Level == a.Level && b.Dist < a.Dist ? b : a;
        }

        /// <summary>Відстань до найближчої з точок у метрах; -1, якщо точок немає.</summary>
        public static double Dist(double lat, double lon, double[][] pts)
        {
            double best = -1;
            foreach (double[] q in pts)
            {
                double k = Math.PI / 180, a = Math.Sin((q[0] - lat) * k / 2), b = Math.Sin((q[1] - lon) * k / 2);
                double d = 2 * 6371000 * Math.Asin(Math.Min(1, Math.Sqrt(a * a + Math.Cos(lat * k) * Math.Cos(q[0] * k) * b * b)));
                if (best < 0 || d < best) best = d;
            }
            return best;
        }
    }
}
