package ua.zagrozy.map;

import java.util.List;
import java.util.Set;

/** Чи сповіщати про загрозу і від чого рахувати відстань. Без Android — щоб логіку можна було перевірити окремо. */
final class Near {
    static final int AREA = 1, CLOSE = 2, VERY = 3;      // у районі · у радіусі · дуже близько (до 2 км)

    static final class Place {
        final String name; final double lat, lon, km;
        Place(String name, double lat, double lon, double km) { this.name = name; this.lat = lat; this.lon = lon; this.km = km; }
    }

    static final class Hit {
        final int level; final double dist; final String place;      // place == null — відстань від самої людини; dist < 0 — рахувати нема від чого
        Hit(int level, double dist, String place) { this.level = level; this.dist = dist; this.place = place; }
    }

    /**
     * Чи сповіщати про загрозу, хоч би як далеко від людини вона була. Вибрано громади — лише про загрози в них;
     * сервер не сказав, де загроза (hrom == null), — сповіщаємо: зайве сповіщення краще за пропущене.
     * @param hrom громада, де загроза зараз; "" — поза громадами карти
     */
    static boolean wide(int radius, boolean area, Set<String> chosen, String hrom) {
        return chosen.isEmpty() ? radius == 0 || area : hrom == null || chosen.contains(hrom);
    }

    /** Кінець заголовка, коли до людини й місць далеко: назва громади, якщо сервер її сказав. */
    static String where(String hrom) { return hrom == null ? " на Нікопольщині" : hrom.isEmpty() ? " на карті" : " · " + hrom; }

    /**
     * @param me     {широта, довгота} людини або null, якщо геолокації немає
     * @param radius радіус навколо людини в км; 0 — лише дуже близько, решту вирішує all
     * @param all    сповіщати, хоч би як далеко (див. wide)
     * @param pts    останні точки загрози; порожньо — місце не назване
     * @return null, якщо сповіщати не треба
     */
    static Hit decide(double[] me, List<Place> places, int radius, boolean all, double[][] pts) {
        Hit best = null;
        if (me != null) best = better(best, hit(null, dist(me[0], me[1], pts), radius * 1000.0, all));
        for (Place p : places) best = better(best, hit(p.name, dist(p.lat, p.lon, pts), p.km * 1000, all));
        if (best == null && all) best = new Hit(AREA, -1, null);
        return best;
    }

    private static Hit hit(String place, double d, double r, boolean all) {
        if (d < 0) return null;
        if (d <= (r > 0 ? Math.min(2000, r) : 2000)) return new Hit(VERY, d, place);
        if (d <= r) return new Hit(CLOSE, d, place);
        return all ? new Hit(AREA, d, place) : null;
    }

    private static Hit better(Hit a, Hit b) {
        if (a == null) return b;
        if (b == null) return a;
        return b.level > a.level || b.level == a.level && b.dist < a.dist ? b : a;
    }

    /** Відстань до найближчої з точок у метрах; -1, якщо точок немає. */
    static double dist(double lat, double lon, double[][] pts) {
        double best = -1;
        for (double[] q : pts) {
            double k = Math.PI / 180, a = Math.sin((q[0] - lat) * k / 2), b = Math.sin((q[1] - lon) * k / 2);
            double d = 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a * a + Math.cos(lat * k) * Math.cos(q[0] * k) * b * b)));
            if (best < 0 || d < best) best = d;
        }
        return best;
    }
}
