package ua.zagrozy.map;

import android.content.Context;
import android.graphics.RectF;
import android.view.MotionEvent;
import android.view.View;
import android.widget.FrameLayout;

import java.util.ArrayList;
import java.util.List;

/** Карта знизу, сторінка зверху. Дотик іде сторінці, якщо під пальцем її кнопка чи панель; інакше — рідній карті. */
public class TouchRouter extends FrameLayout {
    volatile List<RectF> rects = null;          // null — сторінка ще не сказала, де її елементи: усе їй
    View map, web, target;

    public TouchRouter(Context c) { super(c); }

    void setRects(List<RectF> r) { rects = r; }

    boolean onWeb(float x, float y) {
        List<RectF> r = rects;
        if (r == null) return true;
        for (RectF f : r) if (f.contains(x, y)) return true;
        return false;
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) {
        if (map == null || web == null) return super.dispatchTouchEvent(ev);
        int a = ev.getActionMasked();
        if (a == MotionEvent.ACTION_DOWN || target == null) target = onWeb(ev.getX(), ev.getY()) ? web : map;
        boolean r = target.dispatchTouchEvent(ev);
        if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) target = null;
        return r || true;
    }

    static List<RectF> parse(String json, float k) {
        ArrayList<RectF> out = new ArrayList<>();
        try {
            org.json.JSONArray a = new org.json.JSONArray(json);
            for (int i = 0; i < a.length(); i++) {
                org.json.JSONArray q = a.getJSONArray(i);
                float x = (float) q.getDouble(0) * k, y = (float) q.getDouble(1) * k, w = (float) q.getDouble(2) * k, h = (float) q.getDouble(3) * k;
                out.add(new RectF(x, y, x + w, y + h));
            }
        } catch (Exception e) { }
        return out;
    }
}
