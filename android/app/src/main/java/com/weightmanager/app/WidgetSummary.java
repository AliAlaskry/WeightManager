package com.weightmanager.app;

import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Motivational projection of the application's local summary. */
final class WidgetSummary {
    final int streak, streakXp, todayXp, best, dailyDone, dailyTotal;
    final String message, action, route;
    final boolean available, current, paused;

    private WidgetSummary(int streak, int streakXp, int todayXp, int best, int dailyDone, int dailyTotal,
                          String message, String action, String route, boolean available, boolean current, boolean paused) {
        this.streak = streak; this.streakXp = streakXp; this.todayXp = todayXp; this.best = best;
        this.dailyDone = dailyDone; this.dailyTotal = dailyTotal; this.message = message; this.action = action; this.route = route;
        this.available = available; this.current = current; this.paused = paused;
    }
    static WidgetSummary from(String raw, String today) throws Exception {
        if (raw == null || raw.isEmpty()) return empty();
        JSONObject state = new JSONObject(raw);
        JSONObject summary = state.optJSONObject("widgetSummary");
        if (summary == null) return empty();
        boolean current = today.equals(summary.optString("date"));
        boolean yesterday = false;
        try {
            yesterday = java.time.LocalDate.parse(today).minusDays(1).toString().equals(summary.optString("date"));
        } catch (Exception ignored) { }
        boolean paused = PauseWindow.contains(state, today);
        boolean preserve = current || yesterday || (paused && summary.optBoolean("paused", false));
        int streak = preserve ? Math.max(0, summary.optInt("streak", 0)) : 0;
        int streakXp = preserve ? Math.max(0, summary.optInt("streakXp", 0)) : 0;
        int todayXp = current ? Math.max(0, summary.optInt("todayXp", 0)) : 0;
        int dailyTotal = current ? Math.max(0, summary.optInt("dailyTotal", 0)) : 0;
        int dailyDone = current ? Math.min(dailyTotal, Math.max(0, summary.optInt("dailyDone", 0))) : 0;
        int best = Math.max(0, summary.optInt("best", 0));
        String message = paused ? "استرح، ويمكنك الاستئناف عندما تكون جاهزاً."
            : current && streak > 0 ? "استمراريتك تنمو. أحسنت!" : "كل خطوة صغيرة تقرّبك من هدفك.";
        String action = current ? summary.optString("coach", "سجل وجبة") : "ابدأ يومك";
        String route = current ? summary.optString("route", "food") : "food";
        if (!java.util.Arrays.asList("food", "water", "summary", "move", "finish").contains(route)) route = "summary";
        return new WidgetSummary(streak, streakXp, todayXp, best, dailyDone, dailyTotal, message, action, route, true, current, paused);
    }
    static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }
    static WidgetSummary empty() {
        return new WidgetSummary(0, 0, 0, 0, 0, 0, "افتح التطبيق لتبدأ رحلتك", "فتح التطبيق", "summary", false, false, false);
    }
}
