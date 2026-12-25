package com.weightmanager.app;

import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Motivational projection of the application's local summary. */
final class WidgetSummary {
    final int level, streak, progress, remaining, best;
    final String message, action, route;
    final boolean available, current;

    private WidgetSummary(int level, int streak, int progress, int remaining, int best,
                          String message, String action, String route, boolean available, boolean current) {
        this.level = level; this.streak = streak; this.progress = progress; this.remaining = remaining;
        this.best = best; this.message = message; this.action = action; this.route = route;
        this.available = available; this.current = current;
    }
    static WidgetSummary from(String raw, String today) throws Exception {
        if (raw == null || raw.isEmpty()) return empty();
        JSONObject summary = new JSONObject(raw).optJSONObject("widgetSummary");
        if (summary == null) return empty();
        boolean current = today.equals(summary.optString("date"));
        int level = Math.max(1, summary.optInt("level", 1));
        int xp = Math.max(0, summary.optInt("xp", 0));
        int threshold = Math.max(1, summary.optInt("levelXp", 200));
        int progress = xp % threshold;
        int streak = current ? Math.max(0, summary.optInt("streak", 0)) : 0;
        int best = Math.max(0, summary.optInt("best", 0));
        String message = current && streak > 0 ? "استمراريتك تنمو. أحسنت!" : "كل خطوة صغيرة تقرّبك من هدفك.";
        String action = current ? summary.optString("coach", "سجل وجبة") : "ابدأ يومك";
        String route = current ? summary.optString("route", "food") : "food";
        if (!java.util.Arrays.asList("food", "water", "summary", "move", "finish").contains(route)) route = "summary";
        return new WidgetSummary(level, streak, progress, threshold - progress, best, message, action, route, true, current);
    }
    static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }
    static WidgetSummary empty() {
        return new WidgetSummary(1, 0, 0, 200, 0, "افتح التطبيق لتبدأ رحلتك", "فتح التطبيق", "summary", false, false);
    }
}
