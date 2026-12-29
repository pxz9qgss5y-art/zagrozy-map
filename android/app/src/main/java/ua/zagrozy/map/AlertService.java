package ua.zagrozy.map;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Фонова служба: тримає з'єднання з /api/stream і сповіщає про загрози поблизу. */
public class AlertService extends Service implements LocationListener {
    static final String STREAM = MainActivity.URL + "api/stream";
    static final String CH_SRV = "service", CH_NEAR = "near", CH_CLOSE = "close";
    static final int ONGOING = 1;

    volatile boolean run;
    volatile HttpURLConnection conn;
    Thread th;
    volatile Location loc;
    LocationManager lm;
    NotificationManager nm;
    final HashMap<String, Integer> told = new HashMap<>();       // id загрози -> рівень, про який уже сповістили
    final HashMap<String, Long> seenAt = new HashMap<>();
    volatile String state = "з'єднуюсь…";
    volatile int active = -1;
    volatile String lastJson;                                    // останній перелік загроз — переглядаємо, коли змінились місця чи радіус
    final HashSet<String> gone = new HashSet<>();                // завершені, чиї сповіщення вже прибрано
    static final long WAIT_LOC = 60000;                          // стільки чекаємо першого визначення місця, перш ніж сповіщати про весь район
    volatile long locSince;
    final Handler main = new Handler(Looper.getMainLooper());
    final Runnable recheck = () -> { final String j = lastJson; new Thread(() -> { try { if (j != null) handle(j); else refreshOngoing(); } catch (Exception e) { } }).start(); };
    String lastOngoing = "";

    static void start(Context c) {
        Intent i = new Intent(c, AlertService.class);
        if (!Prefs.on(c)) { c.stopService(i); return; }
        try { c.startForegroundService(i); } catch (Exception e) { }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        NotificationChannel srv = new NotificationChannel(CH_SRV, "Робота у фоні", NotificationManager.IMPORTANCE_LOW);
        srv.setShowBadge(false);
        NotificationChannel near = new NotificationChannel(CH_NEAR, "Загроза поблизу", NotificationManager.IMPORTANCE_HIGH);
        near.enableVibration(true);
        NotificationChannel close = new NotificationChannel(CH_CLOSE, "Загроза дуже близько (гучно)", NotificationManager.IMPORTANCE_HIGH);
        close.enableVibration(true);
        close.setVibrationPattern(new long[]{0, 800, 300, 800, 300, 800});
        close.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        close.setBypassDnd(true);
        nm.createNotificationChannel(srv);
        nm.createNotificationChannel(near);
        nm.createNotificationChannel(close);
    }

    boolean hasLoc() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (locSince == 0) locSince = System.currentTimeMillis();
        foreground();
        startLocation();
        main.removeCallbacks(recheck);
        main.post(recheck);                                      // змінились місця, радіус або дозвіл
        if (loc == null) main.postDelayed(recheck, WAIT_LOC + 1000);
        if (th == null || !th.isAlive()) {
            run = true;
            th = new Thread(this::loop, "zagrozy-stream");
            th.start();
        }
        return START_STICKY;
    }

    void foreground() {
        Notification n = ongoing();
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                startForeground(ONGOING, n, hasLoc() ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION | ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                        : ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } catch (Exception e) {                // запуск після перезавантаження без «Дозволити завжди» — без типу «геолокація»
                try { startForeground(ONGOING, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC); } catch (Exception e2) { stopSelf(); }
            }
        } else {
            startForeground(ONGOING, n);
        }
    }

    PendingIntent openApp(String action, int req) {
        Intent i = new Intent(this, MainActivity.class);
        if (action != null) i.setAction(action);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(this, req, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Де людина зараз; null — геолокації немає або її заборонили. */
    double[] me() {
        Location l = loc;
        return l == null || !hasLoc() ? null : new double[]{l.getLatitude(), l.getLongitude()};
    }

    boolean waitingLoc() { return hasLoc() && loc == null && System.currentTimeMillis() - locSince < WAIT_LOC; }

    String ongoingText() {
        int r = Prefs.radius(this);
        List<Near.Place> pl = Prefs.places(this);
        Set<String> hr = Prefs.hroms(this);
        StringBuilder w = new StringBuilder();
        if (!hr.isEmpty()) w.append(android.text.TextUtils.join(", ", hr));
        if (r == 0) { if (hr.isEmpty()) w.append("уся Нікопольщина"); }
        else {
            if (me() != null) w.append(w.length() > 0 ? " · " : "").append("радіус ").append(r).append(" км від вас");
            if (!pl.isEmpty()) {
                w.append(w.length() > 0 ? " · " : "").append("місця: ");
                for (int i = 0; i < pl.size(); i++) w.append(i > 0 ? ", " : "").append(pl.get(i).name);
            }
            if (me() == null && hr.isEmpty()) w.append(w.length() > 0 ? " · " : "").append(waitingLoc() ? "визначаю, де ви" : pl.isEmpty() ? "немає геолокації, тому вся Нікопольщина" : "без геолокації");
        }
        return (active >= 0 ? "Активних загроз: " + active + " · " : "") + w + " · " + state;
    }

    Notification ongoing() {
        String txt = ongoingText();
        lastOngoing = txt;
        return new Notification.Builder(this, CH_SRV)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle("Стежу за загрозами")
                .setContentText(txt)
                .setStyle(new Notification.BigTextStyle().bigText(txt))
                .setOngoing(true)
                .setShowWhen(false)
                .setContentIntent(openApp(null, 0))
                .addAction(new Notification.Action.Builder(null, "Налаштування", openApp(MainActivity.ACT_SETTINGS, 1)).build())
                .build();
    }

    void refreshOngoing() {
        if (!ongoingText().equals(lastOngoing)) nm.notify(ONGOING, ongoing());
    }

    void startLocation() {
        if (!hasLoc()) return;
        try {
            if (lm == null) lm = (LocationManager) getSystemService(LOCATION_SERVICE);
            lm.removeUpdates(this);
            for (String pv : new String[]{LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER, LocationManager.PASSIVE_PROVIDER}) {
                Location l = lm.getLastKnownLocation(pv);
                if (l != null && (loc == null || l.getTime() > loc.getTime())) loc = l;
                if (!lm.isProviderEnabled(pv)) continue;
                long every = LocationManager.GPS_PROVIDER.equals(pv) ? 300000 : 60000;     // GPS рідше — бережемо батарею
                lm.requestLocationUpdates(pv, every, 50, this, Looper.getMainLooper());
            }
        } catch (SecurityException | IllegalArgumentException e) { }
    }

    @Override public void onLocationChanged(Location l) {
        boolean first = loc == null;
        if (first || l.getTime() >= loc.getTime() - 60000) loc = l;
        if (first) main.post(recheck);
    }
    @Override public void onStatusChanged(String p, int s, Bundle b) { }
    @Override public void onProviderEnabled(String p) { }
    @Override public void onProviderDisabled(String p) { }

    void loop() {
        long back = 2000;
        while (run) {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(STREAM).openConnection();
                conn = c;
                c.setConnectTimeout(30000);
                c.setReadTimeout(75000);                        // сервер шле ping кожні 20 с
                c.setRequestProperty("Accept", "text/event-stream");
                c.setRequestProperty("User-Agent", "ZagrozyApp/1 Android");
                int code = c.getResponseCode();
                if (code != 200) throw new IOException("HTTP " + code);
                BufferedReader br = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"), 65536);
                state = "на зв'язку";
                back = 2000;
                refreshOngoing();
                String ev = null, line;
                StringBuilder data = new StringBuilder();
                while (run && (line = br.readLine()) != null) {
                    if (line.isEmpty()) {
                        if ("events".equals(ev) && data.length() > 0) {
                            try { handle(data.toString()); } catch (Exception e) { }
                        }
                        ev = null;
                        data.setLength(0);
                    } else if (line.startsWith("event:")) {
                        ev = line.substring(6).trim();
                    } else if (line.startsWith("data:")) {
                        if (data.length() > 0) data.append('\n');
                        data.append(line.substring(5).trim());
                    }
                }
            } catch (Exception e) {
                state = "немає зв'язку, повтор…";
                lastJson = null;                                // застарілий перелік не переглядаємо: після з'єднання сервер надішле свіжий
                refreshOngoing();
            } finally {
                if (c != null) try { c.disconnect(); } catch (Exception e) { }
            }
            if (!run) break;
            try { Thread.sleep(back); } catch (InterruptedException ie) { break; }
            back = Math.min(back * 2, 60000);
        }
    }

    static String typeName(String t) {
        switch (t) {
            case "fpv": return "FPV-дрон";
            case "drone": return "Шахед";
            case "missile": return "Ракета";
            case "kab": return "КАБ";
            case "arty": return "Обстріл";
            default: return "Загроза";
        }
    }

    synchronized void handle(String json) throws Exception {
        JSONArray a = new JSONArray(json);
        lastJson = json;
        int radius = Prefs.radius(this);
        boolean loud = Prefs.loud(this);
        double[] me = me();
        List<Near.Place> places = Prefs.places(this);
        Set<String> hroms = Prefs.hroms(this);
        boolean area = me == null && places.isEmpty() && !waitingLoc();      // рахувати нема від чого — краще сповістити про весь район, ніж мовчати
        long now = System.currentTimeMillis();
        int act = 0;
        HashSet<String> ended = new HashSet<>();
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.optJSONObject(i);
            if (e == null) continue;
            String id = e.optString("id");
            if ("ended".equals(e.optString("status"))) { ended.add(id); continue; }
            act++;
            seenAt.put(id, now);
            try {                                                           // збій в одній загрозі не повинен глушити решту
                JSONArray pts = e.optJSONArray("pts");
                int n = pts == null ? 0 : pts.length(), from = Math.max(0, n - 3);      // останні три точки маршруту
                double[][] q = new double[n - from][];
                for (int j = from; j < n; j++) q[j - from] = new double[]{pts.getJSONObject(j).getDouble("lat"), pts.getJSONObject(j).getDouble("lon")};
                String hrom = e.has("h") && !e.isNull("h") ? e.optString("h") : null;      // громада, де загроза зараз
                Near.Hit h = Near.decide(me, places, radius, Near.wide(radius, area, hroms, hrom), q);
                if (h == null) continue;
                Integer old = told.get(id);
                if (old != null && old >= h.level) continue;
                notifyThreat(e, id, h, n > 0 ? pts.getJSONObject(n - 1).optString("label") : "місце не назване", loud);
                told.put(id, h.level);
            } catch (Exception ex) { }
        }
        gone.retainAll(ended);
        for (String id : ended) { told.remove(id); if (gone.add(id)) nm.cancel(id, 2); }      // відбій — прибираємо сповіщення, також показане до перезапуску служби
        for (Iterator<Map.Entry<String, Long>> it = seenAt.entrySet().iterator(); it.hasNext(); ) {
            Map.Entry<String, Long> en = it.next();
            if (now - en.getValue() > 3 * 3600000L) { told.remove(en.getKey()); it.remove(); }
        }
        active = act;
        refreshOngoing();
    }

    void notifyThreat(JSONObject e, String id, Near.Hit h, String place, boolean loud) {
        String type = e.optString("type");
        int cnt = e.optInt("count", 1), tier = h.level == Near.VERY ? 2 : 1;
        String title = typeName(type) + (cnt > 1 ? " ×" + cnt : "") + (h.level == Near.VERY ? " — дуже близько!" : h.level == Near.CLOSE ? " поблизу" : Near.where(e.has("h") && !e.isNull("h") ? e.optString("h") : null));
        String txt = place + (h.dist >= 0 ? String.format(" · ~%.1f км від ", h.dist / 1000.0) + (h.place == null ? "вас" : "місця «" + h.place + "»") : "");
        if (e.has("num") && !e.isNull("num")) txt = "№" + e.optInt("num") + " · " + txt;
        Notification.Builder b = new Notification.Builder(this, tier == 2 && loud ? CH_CLOSE : CH_NEAR)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(title)
                .setContentText(txt)
                .setStyle(new Notification.BigTextStyle().bigText(txt))
                .setWhen(e.optLong("t", System.currentTimeMillis()))
                .setShowWhen(true)
                .setAutoCancel(true)
                .setCategory(tier == 2 ? Notification.CATEGORY_ALARM : Notification.CATEGORY_EVENT)
                .setColor(0xffff4a3d)
                .setContentIntent(openApp(null, 0));
        nm.notify(id, 2, b.build());
    }

    @Override
    public void onDestroy() {
        run = false;
        main.removeCallbacks(recheck);
        final HttpURLConnection c = conn;
        if (c != null) new Thread(() -> { try { c.disconnect(); } catch (Exception e) { } }).start();
        if (th != null) th.interrupt();
        try { if (lm != null) lm.removeUpdates(this); } catch (Exception e) { }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) { return null; }
}
