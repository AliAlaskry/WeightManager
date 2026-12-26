package com.weightmanager.app;

import android.content.Context;
import java.time.LocalDate;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the widget and the reminder need for one date. All rules run in the app, which stores the coming
 * days in advance; this class only picks the entry of the current date.
 */
final class WidgetSummary {
    int streak, shields, repair, best, todayXp, dailyDone, dailyTotal, remaining, target;
    double water, waterGoal;
    boolean available, current, paused, calm, counted;
    String coach = "", route = "food";

    static String today() { return LocalDate.now().toString(); }

    static WidgetSummary load(Context context) {
        try (Store store = new Store(context)) {
            return from(store.read(), today());
        } catch (JSONException | RuntimeException unreadable) { return new WidgetSummary(); }
    }

    static WidgetSummary from(String raw, String today) throws JSONException {
        WidgetSummary result = new WidgetSummary();
        JSONObject saved = raw == null || raw.isEmpty() ? null : new JSONObject(raw).optJSONObject("widgetSummary");
        if (saved == null) return result;
        result.available = true;
        result.current = today.equals(saved.optString("date"));
        result.best = saved.optInt("best");
        result.target = saved.optInt("target");
        result.waterGoal = saved.optDouble("waterGoal", 2);
        JSONObject day = entryFor(saved.optJSONArray("forecast"), today);
        // Documents last saved by 2.10 have no forecast.
        if (day == null) day = saved;
        result.streak = day.optInt("streak");
        result.shields = day.optInt("shields");
        result.repair = day.optInt("repair");
        result.calm = day.optBoolean("calm");
        result.paused = day.optBoolean("paused");
        result.remaining = result.target;
        if (!result.current) return result;
        result.counted = day.optBoolean("counted");
        result.todayXp = saved.optInt("todayXp");
        result.dailyDone = saved.optInt("dailyDone");
        result.dailyTotal = saved.optInt("dailyTotal");
        result.remaining = saved.optInt("remaining");
        result.water = saved.optDouble("water", 0);
        result.coach = saved.optString("coach");
        result.route = saved.optString("route", "food");
        return result;
    }
    /** The entry of the date, or the last one known when the app was not opened for longer. */
    private static JSONObject entryFor(JSONArray forecast, String date) {
        JSONObject latest = null;
        for (int i = 0; forecast != null && i < forecast.length(); i++) {
            JSONObject entry = forecast.optJSONObject(i);
            if (entry != null && entry.optString("date").compareTo(date) <= 0) latest = entry;
        }
        return latest;
    }
}
