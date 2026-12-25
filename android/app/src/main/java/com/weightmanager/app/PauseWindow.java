package com.weightmanager.app;

import org.json.JSONArray;
import org.json.JSONObject;

/** Reads the same inclusive-start, exclusive-end pause intervals as the app. */
final class PauseWindow {
    static boolean contains(JSONObject state, String date) {
        JSONArray periods = state.optJSONArray("streakPauses");
        if (periods == null) return false;
        for (int i = 0; i < periods.length(); i++) {
            JSONObject p = periods.optJSONObject(i);
            if (p == null) continue;
            String start = p.optString("start", "");
            String end = p.isNull("end") ? "" : p.optString("end", "");
            if (!start.isEmpty() && start.compareTo(date) <= 0 && (end.isEmpty() || date.compareTo(end) < 0)) return true;
        }
        return false;
    }
    private PauseWindow() { }
}
