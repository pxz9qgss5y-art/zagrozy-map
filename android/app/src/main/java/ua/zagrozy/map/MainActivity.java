package ua.zagrozy.map;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.PointF;
import android.graphics.RectF;
import android.util.Base64;
import android.view.Gravity;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;
import org.maplibre.android.MapLibre;
import org.maplibre.android.camera.CameraPosition;
import org.maplibre.android.camera.CameraUpdateFactory;
import org.maplibre.android.geometry.LatLng;
import org.maplibre.android.geometry.LatLngBounds;
import org.maplibre.android.maps.MapLibreMap;
import org.maplibre.android.maps.MapView;
import org.maplibre.android.maps.Style;
import org.maplibre.android.style.sources.GeoJsonSource;
import org.maplibre.android.style.sources.Source;
import org.maplibre.geojson.Feature;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {
    static final String HOST = "zagrozy-map.onrender.com";
    static final String URL = "https://" + HOST + "/";
    static final String APP_URL = URL + "?app=1";
    static final String ACT_SETTINGS = "ua.zagrozy.map.SETTINGS";
    static final int[] RADII = {1, 2, 5, 10, 20, 0};

    WebView web;
    boolean vk;
    String startUrl;
    MapView mapView;
    MapLibreMap map;
    Style style;
    TouchRouter root;
    float dens;
    final Map<String, String> data = new LinkedHashMap<>();          // останні дані кожного шару — повертаємо після зміни стилю
    final Map<String, Bitmap> images = new HashMap<>();
    final Map<String, Boolean> sdf = new HashMap<>();
    GeolocationPermissions.Callback geoCb;
    String geoOrigin;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        MapLibre.getInstance(this);
        getWindow().setStatusBarColor(0xff0d1014);
        getWindow().setNavigationBarColor(0xff0d1014);
        dens = getResources().getDisplayMetrics().density;
        root = new TouchRouter(this);
        root.setBackgroundColor(0xff0b0f17);
        vk = vulkanOk();
        startUrl = vk ? APP_URL : URL;            // без Vulkan (старі або слабкі пристрої) — звичайна веб-карта, як на сайті
        if (vk) {
            try {
                mapView = new MapView(this);
                mapView.onCreate(saved);
                root.addView(mapView, new android.widget.FrameLayout.LayoutParams(-1, -1));
                root.map = mapView;
            } catch (Throwable t) { mapView = null; vk = false; startUrl = URL; }
        }
        setContentView(root);
        makeWeb();
        if (mapView != null) mapView.getMapAsync(m -> {
            map = m;
            m.getUiSettings().setCompassEnabled(false);
            m.getUiSettings().setLogoGravity(Gravity.END | Gravity.CENTER_VERTICAL);
            m.getUiSettings().setAttributionGravity(Gravity.END | Gravity.CENTER_VERTICAL);
            m.getUiSettings().setAttributionMargins(0, (int) (40 * dens), (int) (8 * dens), 0);
            m.moveCamera(CameraUpdateFactory.newCameraPosition(new CameraPosition.Builder().target(new LatLng(47.567, 34.396)).zoom(11).build()));
            m.addOnCameraIdleListener(() -> {
                CameraPosition c = m.getCameraPosition();
                if (c.target == null) return;
                js(String.format(Locale.US, "window.APPcam&&APPcam(%.6f,%.6f,%.3f,%.1f,%.1f)", c.target.getLongitude(), c.target.getLatitude(), c.zoom, c.bearing, c.tilt));
            });
            m.addOnMapClickListener(p -> {
                PointF s = m.getProjection().toScreenLocation(p);
                float r = 26 * dens;
                try {
                    List<Feature> fs = m.queryRenderedFeatures(new RectF(s.x - r, s.y - r, s.x + r, s.y + r), "app-head", "app-glow");
                    for (Feature f : fs) {
                        if (f.hasProperty("id")) { js("window.APPtap&&APPtap(" + JSONObject.quote(f.getStringProperty("id")) + ")"); return true; }
                    }
                } catch (Exception e) { }
                press(p, 0);                 // порожнє місце — сторінка покаже «Що тут?» з кнопкою «＋ Моє місце»
                return false;
            });
            m.addOnMapLongClickListener(p -> { press(p, 1); return true; });
            String pend = pendingStyle;
            if (pend != null) applyStyle(pend);
        });
        if (saved != null) web.restoreState(saved); else web.loadUrl(startUrl);
        askPermissions();
        AlertService.start(this);
        handle(getIntent());
        if (!Prefs.p(this).getBoolean("intro", false)) intro();
    }

    void makeWeb() {
        web = new WebView(this);
        web.setBackgroundColor(vk ? Color.TRANSPARENT : 0xff0d1014);
        root.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        root.web = web;
        root.setRects(null);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " ZagrozyApp/1");
        web.addJavascriptInterface(new Bridge(), "ZagrozyApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) { syncPlaces(); }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }   // t.me та інші — у Telegram / браузері
                return true;
            }

            // процес сторінки впав (брак пам'яті, збій відеодрайвера) — без цього падав би весь додаток; створюємо сторінку заново
            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                try { root.removeView(v); v.destroy(); } catch (Exception e) { }
                if (!isFinishing() && !isDestroyed()) { makeWeb(); web.loadUrl(startUrl); }
                return true;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) {
                    v.loadDataWithBaseURL(null, "<html><body style='background:#0d1014;color:#dfe6ee;font:18px sans-serif;"
                            + "display:flex;align-items:center;justify-content:center;height:90vh;text-align:center'>"
                            + "<div>Немає з'єднання з мапою.<br><br>Повтор через 5 с…</div>"
                            + "<script>setTimeout(function(){location.href='" + startUrl + "'},5000)</script></body></html>",
                            "text/html", "utf-8", null);
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (hasLoc()) { cb.invoke(origin, true, false); return; }
                geoCb = cb; geoOrigin = origin;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
            }
        });
    }

    /** Чи є на пристрої Vulkan (потрібен рідній карті). */
    boolean vulkanOk() {
        try {
            if (Build.VERSION.SDK_INT < 26) return false;
            if (!getPackageManager().hasSystemFeature(PackageManager.FEATURE_VULKAN_HARDWARE_VERSION, 0x400003)) return false;   // Vulkan 1.0.3+
            if (Prefs.p(this).getBoolean("noVulkan", false)) return false;
            return true;
        } catch (Throwable t) { return false; }
    }

    boolean hasLoc() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    void askPermissions() {
        ArrayList<String> need = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            need.add(Manifest.permission.POST_NOTIFICATIONS);
        if (!hasLoc()) {
            need.add(Manifest.permission.ACCESS_FINE_LOCATION);
            need.add(Manifest.permission.ACCESS_COARSE_LOCATION);
        }
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), 2);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (geoCb != null) { geoCb.invoke(geoOrigin, hasLoc(), false); geoCb = null; }
        AlertService.start(this);                 // перезапуск, щоб служба почала брати геолокацію
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        handle(i);
    }

    void handle(Intent i) {
        if (i != null && ACT_SETTINGS.equals(i.getAction())) web.post(this::settings);
    }

    @Override
    protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        web.saveState(b);
        if (mapView != null) mapView.onSaveInstanceState(b);
    }

    @Override protected void onStart() { super.onStart(); if (mapView != null) mapView.onStart(); }
    @Override protected void onResume() { super.onResume(); if (mapView != null) mapView.onResume(); web.onResume(); web.removeCallbacks(syncTick); web.postDelayed(syncTick, 3000); }
    @Override protected void onPause() { super.onPause(); web.removeCallbacks(syncTick); syncPlaces(); web.onPause(); if (mapView != null) mapView.onPause(); }
    @Override protected void onStop() { super.onStop(); if (mapView != null) mapView.onStop(); }
    @Override public void onLowMemory() { super.onLowMemory(); if (mapView != null) mapView.onLowMemory(); }
    @Override protected void onDestroy() { map = null; style = null; if (mapView != null) mapView.onDestroy(); try { web.destroy(); } catch (Exception e) { } super.onDestroy(); }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.APPback?APPback():false", v -> {
            if ("true".equals(v)) return;
            if (web.canGoBack()) web.goBack(); else moveTaskToBack(true);
        });
    }

    void ui(Runnable r) {
        runOnUiThread(() -> { if (isFinishing() || isDestroyed()) return; try { r.run(); } catch (Throwable t) { } });
    }

    // «Мої місця» живуть у сторінці — переносимо їх службі сповіщень. Сторінка помилки чи чужа адреса дає null, і місця лишаються, які були
    static final String JS_PLACES = "(function(){try{return location.host==='" + HOST + "'?(localStorage.getItem('tm_places')||'[]'):null}catch(e){return null}})()";
    // Вибір громад для сповіщень — теж зі сторінки. Стара сторінка (без APPhrom) чи ще не завантажена дає null, і вибір лишається, який був
    static final String JS_HROM = "(function(){try{return location.host==='" + HOST + "'&&window.APPhrom?JSON.stringify(APPhrom()):null}catch(e){return null}})()";
    static final String JS_PUSH = "window.APPset&&APPset()";
    final Runnable syncTick = new Runnable() {
        @Override public void run() { syncPlaces(); web.postDelayed(this, 3000); }
    };

    void syncPlaces() {
        try {
            web.evaluateJavascript(JS_PLACES, v -> {
                try {
                    Object s = new org.json.JSONTokener(String.valueOf(v)).nextValue();
                    if (s instanceof String && Prefs.setPlaces(this, (String) s)) AlertService.start(this);      // служба одразу перегляне загрози
                } catch (Exception e) { }
            });
            web.evaluateJavascript(JS_HROM, v -> {
                try {
                    Object s = new org.json.JSONTokener(String.valueOf(v)).nextValue();
                    if (s instanceof String && Prefs.setHroms(this, (String) s)) AlertService.start(this);
                } catch (Exception e) { }
            });
        } catch (Exception e) { }
    }

    void press(LatLng p, int lg) {
        js(String.format(Locale.US, "window.APPpress&&APPpress(%.6f,%.6f,%d)", p.getLongitude(), p.getLatitude(), lg));
    }

    void js(String code) {
        runOnUiThread(() -> { if (isFinishing() || isDestroyed()) return; try { web.evaluateJavascript(code, null); } catch (Exception e) { } });
    }

    // ---------------- рідна карта: що наказує сторінка ----------------
    volatile String pendingStyle;

    void applyStyle(String json) {
        if (map == null) { pendingStyle = json; return; }
        pendingStyle = null;
        map.setStyle(new Style.Builder().fromJson(json), st -> {
            style = st;
            for (Map.Entry<String, Bitmap> en : images.entrySet()) {
                try { st.addImage(en.getKey(), en.getValue(), Boolean.TRUE.equals(sdf.get(en.getKey()))); } catch (Exception e) { }
            }
            for (Map.Entry<String, String> en : data.entrySet()) setData(en.getKey(), en.getValue());
        });
    }

    void setData(String id, String json) {
        Style st = style;
        if (st == null || !st.isFullyLoaded()) return;
        try {
            Source s = st.getSource(id);
            if (s instanceof GeoJsonSource) ((GeoJsonSource) s).setGeoJson(json);
        } catch (Exception e) { }
    }

    void camera(String json) {
        if (map == null) return;
        try {
            JSONObject o = new JSONObject(json);
            CameraPosition.Builder b = new CameraPosition.Builder(map.getCameraPosition());
            JSONArray c = o.optJSONArray("c");
            if (c != null && c.length() == 2) b.target(new LatLng(c.getDouble(1), c.getDouble(0)));
            if (o.has("z") && !o.isNull("z")) b.zoom(o.getDouble("z"));
            if (o.has("b") && !o.isNull("b")) b.bearing(o.getDouble("b"));
            if (o.has("p") && !o.isNull("p")) b.tilt(o.getDouble("p"));
            int d = o.optInt("d", 0);
            if (d > 0) map.animateCamera(CameraUpdateFactory.newCameraPosition(b.build()), d);
            else map.moveCamera(CameraUpdateFactory.newCameraPosition(b.build()));
        } catch (Exception e) { }
    }

    void fit(String json) {
        if (map == null) return;
        try {
            JSONObject o = new JSONObject(json);
            JSONArray b = o.getJSONArray("b"), p = o.optJSONArray("p");
            double w = b.getJSONArray(0).getDouble(0), s = b.getJSONArray(0).getDouble(1), e = b.getJSONArray(1).getDouble(0), n = b.getJSONArray(1).getDouble(1);
            int pl = 40, pt = 40, pr = 40, pb = 40;
            if (p != null && p.length() == 4) {
                pl = (int) (p.getDouble(0) * dens); pt = (int) (p.getDouble(1) * dens); pr = (int) (p.getDouble(2) * dens); pb = (int) (p.getDouble(3) * dens);
            }
            int d = o.optInt("d", 800);
            if (Math.abs(n - s) < 1e-4 && Math.abs(e - w) < 1e-4) {             // одна точка — просто наближаємо
                CameraPosition cp = new CameraPosition.Builder(map.getCameraPosition()).target(new LatLng(n, e)).zoom(o.optDouble("mz", 13)).build();
                map.animateCamera(CameraUpdateFactory.newCameraPosition(cp), Math.max(1, d));
                return;
            }
            LatLngBounds bb = new LatLngBounds.Builder().include(new LatLng(s, w)).include(new LatLng(n, e)).build();
            map.animateCamera(CameraUpdateFactory.newLatLngBounds(bb, pl, pt, pr, pb), Math.max(1, d));
        } catch (Exception e) { }
    }

    void image(String name, String dataUrl, boolean isSdf) {
        try {
            byte[] b = Base64.decode(dataUrl.substring(dataUrl.indexOf(',') + 1), Base64.DEFAULT);
            Bitmap bm = BitmapFactory.decodeByteArray(b, 0, b.length);
            if (bm == null) return;
            bm.setDensity(android.util.DisplayMetrics.DENSITY_DEFAULT * 2);      // малюнки зі сторінки — у 2× щільності
            images.put(name, bm);
            sdf.put(name, isSdf);
            Style st = style;
            if (st != null && st.isFullyLoaded()) st.addImage(name, bm, isSdf);
        } catch (Exception e) { }
    }

    void intro() {
        new AlertDialog.Builder(this)
                .setTitle("Сповіщення про загрози")
                .setMessage("Додаток у фоні стежить за загрозами і сповіщає, коли щось у радіусі " + Prefs.radius(this)
                        + " км від вас або біля ваших місць на карті. Якщо немає ні геолокації, ні місць, сповіщає про всю Нікопольщину. Свою громаду можна вибрати на карті: «Ще», далі «Сповіщення на телефон».\n\nНа Xiaomi, щоб сповіщення не зникали:\n• дозвольте «Автозапуск»;\n"
                        + "• у «Контролі активності» батареї оберіть «Без обмежень».\n\n"
                        + "Налаштування — у сповіщенні «Стежу за загрозами» або довге натискання на іконку додатка.")
                .setPositiveButton("Налаштувати Xiaomi", (d, w) -> xiaomi())
                .setNegativeButton("Пізніше", null)
                .show();
        Prefs.p(this).edit().putBoolean("intro", true).apply();
    }

    void settings() {
        SharedPreferences p = Prefs.p(this);
        int r = Prefs.radius(this);
        String[] items = {
                "Сповіщення: " + (Prefs.on(this) ? "увімкнено" : "вимкнено"),
                "Радіус від вас: " + (r == 0 ? "уся Нікопольщина" : r + " км"),
                "Гучний сигнал, коли ≤ 2 км: " + (Prefs.loud(this) ? "так" : "ні"),
                "Геолокація у фоні («Дозволити завжди»)",
                "Xiaomi: автозапуск і батарея",
                "Оновити мапу",
                "Рушій карти: " + (vk ? "Vulkan (рідний)" : "веб (як на сайті)") + " — змінити",
                "Громади: " + (Prefs.hroms(this).isEmpty() ? "не вибрано" : android.text.TextUtils.join(", ", Prefs.hroms(this))) + " — вибрати на карті"
        };
        new AlertDialog.Builder(this).setTitle("Налаштування").setItems(items, (d, w) -> {
            switch (w) {
                case 0:
                    p.edit().putBoolean("on", !Prefs.on(this)).apply();
                    AlertService.start(this);
                    settings();
                    break;
                case 1:
                    String[] rs = new String[RADII.length];
                    for (int k = 0; k < RADII.length; k++) rs[k] = RADII[k] == 0 ? "Уся Нікопольщина" : RADII[k] + " км";
                    new AlertDialog.Builder(this).setTitle("Сповіщати, якщо загроза ближче ніж").setItems(rs, (d2, k) -> {
                        p.edit().putInt("radius", RADII[k]).apply();
                        AlertService.start(this);
                        settings();
                    }).show();
                    break;
                case 2:
                    p.edit().putBoolean("loud", !Prefs.loud(this)).apply();
                    settings();
                    break;
                case 3:
                    if (Build.VERSION.SDK_INT >= 29) {
                        if (!hasLoc()) askPermissions();
                        else requestPermissions(new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION}, 3);
                    }
                    break;
                case 4:
                    xiaomi();
                    break;
                case 5:
                    web.loadUrl(startUrl);
                    break;
                case 6:
                    p.edit().putBoolean("noVulkan", vk).apply();     // якщо на пристрої рідна карта глючить — можна перейти на веб-карту і назад
                    recreate();
                    break;
                case 7:
                    js(JS_PUSH);                     // відкриває «Сповіщення на телефон» на сторінці карти
                    break;
            }
        }).show();
    }

    void xiaomi() {
        try {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (!pm.isIgnoringBatteryOptimizations(getPackageName())) {
                startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
            }
        } catch (Exception e) { }
        try {
            Intent i = new Intent();
            i.setComponent(new ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"));
            startActivity(i);
            Toast.makeText(this, "Увімкніть «Загрози» у списку автозапуску", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            try {
                startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
            } catch (Exception e2) { }
        }
    }

    class Bridge {
        @JavascriptInterface
        public void style(String json) { ui(() -> applyStyle(json)); }

        @JavascriptInterface
        public void data(String id, String json) {
            ui(() -> { data.put(id, json); setData(id, json); });
        }

        @JavascriptInterface
        public void image(String name, String dataUrl, boolean isSdf) { ui(() -> MainActivity.this.image(name, dataUrl, isSdf)); }

        @JavascriptInterface
        public void cam(String json) { ui(() -> camera(json)); }

        @JavascriptInterface
        public void fit(String json) { ui(() -> MainActivity.this.fit(json)); }

        @JavascriptInterface
        public void hit(String json) { root.setRects(TouchRouter.parse(json, dens)); }

        @JavascriptInterface
        public String info() { return "{\"app\":1,\"hrom\":1,\"radius\":" + Prefs.radius(MainActivity.this) + "}"; }

        @JavascriptInterface
        public void settings() { runOnUiThread(MainActivity.this::settings); }
    }
}
