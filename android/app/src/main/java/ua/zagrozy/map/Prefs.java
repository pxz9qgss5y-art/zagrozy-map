package ua.zagrozy.map;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

final class Prefs {
    static SharedPreferences p(Context c) {
        return c.getSharedPreferences("zagrozy", Context.MODE_PRIVATE);
    }
    static boolean on(Context c) { return p(c).getBoolean("on", true); }
    static int radius(Context c) { return p(c).getInt("radius", 5); }      // км; 0 — уся Нікопольщина
    static boolean loud(Context c) { return p(c).getBoolean("loud", true); }

    /** «Мої місця» зі сторінки карти. Зберігаються тут, щоб служба знала їх і без відкритого додатка, і після перезапуску телефона. */
    static List<Near.Place> places(Context c) { return parsePlaces(p(c).getString("places", "[]")); }

    /** @return true, якщо місця змінились */
    static boolean setPlaces(Context c, String json) {
        try { new JSONArray(json); } catch (Exception e) { return false; }        // не список — лишаємо, що було
        if (json.equals(p(c).getString("places", "[]"))) return false;
        p(c).edit().putString("places", json).apply();
        return true;
    }

    /** Громади, вибрані на карті («Ще» → «Сповіщення на телефон»). Порожньо — не вибрано, діють радіус і місця. */
    static Set<String> hroms(Context c) { return parseHroms(p(c).getString("hroms", "[]")); }

    /** @return true, якщо вибір змінився */
    static boolean setHroms(Context c, String json) {
        try { new JSONArray(json); } catch (Exception e) { return false; }        // не список — лишаємо, що було
        if (json.equals(p(c).getString("hroms", "[]"))) return false;
        p(c).edit().putString("hroms", json).apply();
        return true;
    }

    static Set<String> parseHroms(String json) {
        LinkedHashSet<String> out = new LinkedHashSet<>();
        try {
            JSONArray a = new JSONArray(json);
            for (int i = 0; i < a.length() && i < 100; i++) { String s = a.optString(i, ""); if (!s.isEmpty()) out.add(s); }
        } catch (Exception e) { }
        return out;
    }

    static List<Near.Place> parsePlaces(String json) {
        ArrayList<Near.Place> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(json);
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.optJSONObject(i);
                if (o == null) continue;
                double lat = o.optDouble("lat"), lon = o.optDouble("lon"), r = o.optDouble("r", 3);
                if (Double.isNaN(lat) || Double.isNaN(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
                out.add(new Near.Place(o.optString("n", "Місце"), lat, lon, r > 0 ? Math.min(r, 100) : 3));
            }
        } catch (Exception e) { }
        return out;
    }
}
