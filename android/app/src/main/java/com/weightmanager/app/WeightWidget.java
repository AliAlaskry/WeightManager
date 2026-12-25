package com.weightmanager.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.ComponentName;
import android.content.Intent;
import android.widget.RemoteViews;
import org.json.JSONObject;
import java.util.Locale;

public class WeightWidget extends AppWidgetProvider {
    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        update(c, m, m.getAppWidgetIds(new ComponentName(c, WeightWidget.class)));
    }
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { update(c, m, ids); }
    private static void update(Context c, AppWidgetManager m, int[] ids) {
        String weight = "سجّل وزنك", detail = "افتح التطبيق للبدء";
        Store store = new Store(c);
        try {
            String raw = store.read();
            if (!raw.isEmpty()) {
                JSONObject state = new JSONObject(raw), days = state.optJSONObject("days");
                double latest = 0;
                String date = "";
                if (days != null) {
                    java.util.Iterator<String> it = days.keys();
                    while (it.hasNext()) {
                        String key = it.next();
                        JSONObject day = days.optJSONObject(key);
                        double w = day == null ? 0 : day.optDouble("weight", 0);
                        if (w > 0 && key.compareTo(date) > 0) { date = key; latest = w; }
                    }
                }
                if (latest > 0) {
                    weight = String.format(Locale.US, "%.1f كجم", latest);
                    detail = "آخر قياس • " + date;
                } else {
                    JSONObject settings = state.optJSONObject("settings");
                    double initial = settings == null ? 0 : settings.optDouble("weight", settings.optDouble("start", 0));
                    if (initial > 0) {
                        weight = String.format(Locale.US, "%.1f كجم", initial);
                        detail = "الوزن الابتدائي";
                    }
                }
            }
        } catch (Exception ignored) {} finally { store.close(); }
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
            v.setTextViewText(R.id.widget_weight, weight);
            v.setTextViewText(R.id.widget_detail, detail);
            v.setOnClickPendingIntent(R.id.widget_weight, PendingIntent.getActivity(c, 0,
                new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            v.setOnClickPendingIntent(R.id.widget_open, PendingIntent.getActivity(c, 0,
                new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            v.setOnClickPendingIntent(R.id.widget_log, PendingIntent.getActivity(c, 1,
                new Intent(c, MainActivity.class).setAction("com.weightmanager.app.LOG_WEIGHT")
                    .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            m.updateAppWidget(id, v);
        }
    }
}
