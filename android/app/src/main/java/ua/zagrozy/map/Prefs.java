package ua.zagrozy.map;

import android.content.Context;
import android.content.SharedPreferences;

final class Prefs {
    static SharedPreferences p(Context c) {
        return c.getSharedPreferences("zagrozy", Context.MODE_PRIVATE);
    }
    static boolean on(Context c) { return p(c).getBoolean("on", true); }
    static int radius(Context c) { return p(c).getInt("radius", 5); }      // км; 0 — уся Нікопольщина
    static boolean loud(Context c) { return p(c).getBoolean("loud", true); }
}
