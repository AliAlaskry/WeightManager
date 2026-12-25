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
        String weight = "سجّل وزنك", detail = "افتح التطبيق للبدء", energy = "ملخص اليوم", stats = "";
        Store store = new Store(c);
        try {
            String raw = store.read();
            if (!raw.isEmpty()) {
                JSONObject state = new JSONObject(raw), days = state.optJSONObject("days");
                String today = new java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new java.util.Date());
                JSONObject dayToday = days == null ? null : days.optJSONObject(today);
                double calories = 0;
                if (dayToday != null) {
                    org.json.JSONArray meals = dayToday.optJSONArray("meals"), foods = state.optJSONArray("foods");
                    for (int j = 0; meals != null && j < meals.length(); j++) {
                        JSONObject meal = meals.optJSONObject(j);
                        org.json.JSONArray items = meal == null ? null : meal.optJSONArray("items");
                        for (int k = 0; items != null && k < items.length(); k++) {
                            JSONObject item = items.optJSONObject(k);
                            if (item == null) continue;
                            JSONObject food = item.optJSONObject("snapshot");
                            for (int f = 0; food == null && foods != null && f < foods.length(); f++) {
                                JSONObject candidate = foods.optJSONObject(f);
                                if (candidate != null && candidate.optString("id").equals(item.optString("id"))) food = candidate;
                            }
                            if (food != null) calories += item.optDouble("g", 0) * food.optDouble("cal", 0) / 100;
                        }
                    }
                }
                energy = String.format(Locale.US, "أكلت %.0f / %.0f سعرة", calories, state.optDouble("widgetGoal", 0));
                JSONObject summary = state.optJSONObject("widgetSummary");
                if (summary != null) {
                    boolean current = today.equals(summary.optString("date"));
                    double protein = current ? summary.optDouble("protein", 0) : 0;
                    double minutes = current ? summary.optDouble("minutes", 0) : 0;
                    double km = current ? summary.optDouble("km", 0) : 0;
                    double water = current ? summary.optDouble("water", 0) : 0;
                    double sleep = current ? summary.optDouble("sleep", 0) : 0;
                    stats = String.format(Locale.US, "بروتين %.0f جم · حركة %.0f د / %.1f كم\nماء %.2f ل · نوم %.1f س", protein, minutes, km, water, sleep);
                    if (current) energy += String.format(Locale.US, " · صافي %+.0f", summary.optDouble("balance", 0));
                }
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
            v.setTextViewText(R.id.widget_energy, energy);
            v.setTextViewText(R.id.widget_stats, stats);
            v.setOnClickPendingIntent(R.id.widget_weight, PendingIntent.getActivity(c, 0,
                new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            v.setOnClickPendingIntent(R.id.widget_open, PendingIntent.getActivity(c, 0,
                new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            int[] buttons = {R.id.widget_log, R.id.widget_food, R.id.widget_move, R.id.widget_water, R.id.widget_sleep, R.id.widget_measures, R.id.widget_summary};
            String[] routes = {"weight", "food", "move", "water", "sleep", "measures", "summary"};
            for (int i = 0; i < buttons.length; i++) {
                Intent intent = new Intent(c, MainActivity.class).setAction("com.weightmanager.app.WIDGET_" + routes[i])
                    .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                v.setOnClickPendingIntent(buttons[i], PendingIntent.getActivity(c, i + 1, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            }
            m.updateAppWidget(id, v);
        }
    }
}
