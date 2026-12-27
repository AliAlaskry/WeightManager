package com.weightmanager.app;

import android.content.Context;
import java.time.LocalDate;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the widget and the reminder need for one date. All rules run in the app, which stores the coming
 * days in advance; this class picks the entry of the current date and adds what was tapped on the widget since.
 */
final class WidgetSummary {
    private static final double CUP = 0.25;
    private static final int WALK_MINUTES = 10;
    int streak, shields, repair, dailyDone, dailyTotal, remaining, target, minutes;
    double water;
    boolean available, current, paused, calm, counted;
    String coach = "";

    static String today() { return LocalDate.now().toString(); }

    static WidgetSummary load(Context context) {
        try (Store store = new Store(context)) {
            return from(store.read(), store.entries(), today());
        } catch (JSONException | RuntimeException unreadable) { return new WidgetSummary(); }
    }

    static WidgetSummary from(String raw, String entries, String today) throws JSONException {
        WidgetSummary result = new WidgetSummary();
        JSONObject saved = raw == null || raw.isEmpty() ? null : new JSONObject(raw).optJSONObject("widgetSummary");
        if (saved == null) return result;
        result.available = true;
        result.current = today.equals(saved.optString("date"));
        result.target = saved.optInt("target");
        JSONObject day = entryFor(saved.optJSONArray("forecast"), today);
        // Documents last saved by 2.10 have no forecast.
        if (day == null) day = saved;
        // Yesterday's movement raised yesterday's target only.
        if (!result.current) result.target = day.optInt("target", result.target);
        result.streak = day.optInt("streak");
        result.shields = day.optInt("shields");
        result.repair = day.optInt("repair");
        result.calm = day.optBoolean("calm");
        result.paused = day.optBoolean("paused");
        result.dailyTotal = saved.optInt("dailyTotal");
        result.remaining = result.target;
        if (result.current) {
            result.counted = day.optBoolean("counted");
            result.dailyDone = saved.optInt("dailyDone");
            result.remaining = saved.optInt("remaining");
            result.water = saved.optDouble("water", 0);
            result.minutes = saved.optInt("minutes");
            result.coach = saved.optString("coach");
        }
        result.include(new JSONArray(entries), today, saved.optInt("walkGain"));
        return result;
    }
    /** Entries the app has not taken yet. */
    private void include(JSONArray entries, String today, int walkGain) {
        for (int i = 0; i < entries.length(); i++) {
            JSONObject entry = entries.optJSONObject(i);
            if (entry == null || !today.equals(entry.optString("date"))) continue;
            if (WidgetActionReceiver.WATER.equals(entry.optString("kind"))) water += CUP;
            else { minutes += WALK_MINUTES; target += walkGain; remaining += walkGain; }
        }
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
