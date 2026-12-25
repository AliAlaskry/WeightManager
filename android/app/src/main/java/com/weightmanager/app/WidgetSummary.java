package com.weightmanager.app;

import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Read-only widget projection of the same SQLite document used by the app. */
final class WidgetSummary {
    final String weight, detail, net, energy, stats, coach, route, goal;
    final int progress;
    final boolean surplus, available;

    private WidgetSummary(String weight, String detail, String net, String energy,
                          String stats, int progress, boolean surplus, boolean available, String coach, String route, String goal) {
        this.weight = weight;
        this.detail = detail;
        this.net = net;
        this.energy = energy;
        this.stats = stats;
        this.progress = progress;
        this.surplus = surplus;
        this.available = available;
        this.coach = coach;
        this.route = route;
        this.goal = goal;
    }

    static WidgetSummary from(String raw, String today) throws Exception {
        if (raw == null || raw.isEmpty()) return empty();
        JSONObject state = new JSONObject(raw), days = state.optJSONObject("days");
        JSONObject settings = state.optJSONObject("settings");
        double weight = settings == null ? 0 : settings.optDouble("weight", settings.optDouble("start", 0));
        String date = "";
        if (days != null) {
            java.util.Iterator<String> keys = days.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                JSONObject day = days.optJSONObject(key);
                double candidate = day == null ? 0 : day.optDouble("weight", 0);
                if (candidate > 0 && key.compareTo(date) > 0) { date = key; weight = candidate; }
            }
        }
        String weightText = weight > 0 ? format("%.1f كجم", weight) : "سجّل وزنك";
        String detail = !date.isEmpty() ? "آخر قياس · " + date : weight > 0 ? "الوزن الابتدائي" : "افتح التطبيق للبدء";
        JSONObject summary = state.optJSONObject("widgetSummary");
        if (summary == null) return new WidgetSummary(weightText, detail, "افتح التطبيق لتحديث الملخص",
            "", "", 0, false, false, "افتح التطبيق للبدء", "summary", "");
        boolean current = today.equals(summary.optString("date"));
        double calories = current ? summary.optDouble("cal", 0) : 0;
        double goal = current ? summary.optDouble("goal", 0)
            : Math.max(0, summary.optDouble("goal", 0) - summary.optDouble("exercise", 0));
        double base = summary.optDouble("base", summary.optDouble("cal", 0)
            - summary.optDouble("exercise", 0) - summary.optDouble("balance", 0));
        double net = current ? summary.optDouble("balance", 0) : -base;
        String sign = net < -0.5 ? "−" : net > 0.5 ? "+" : "";
        String meaning = net < -0.5 ? "عجز" : net > 0.5 ? "فائض" : "توازن";
        String netText = "صافي الطاقة  " + "\u200e" + sign + format("%.0f", Math.abs(net)) + "\u200e · " + meaning;
        String energy = format("أكلت %.0f / %.0f سعرة", calories, goal);
        String stats = format("بروتين %.0f جم · حركة %.0f د / %.1f كم\nماء %.2f ل · نوم %.1f س",
            current ? summary.optDouble("protein", 0) : 0, current ? summary.optDouble("minutes", 0) : 0,
            current ? summary.optDouble("km", 0) : 0, current ? summary.optDouble("water", 0) : 0,
            current ? summary.optDouble("sleep", 0) : 0);
        int progress = goal > 0 ? (int)Math.min(100, Math.max(0, calories / goal * 100)) : 0;
        String coach = current ? summary.optString("coach", "سجل وجبة") : "سجل وجبة";
        String route = current ? summary.optString("route", "food") : "food";
        if (!java.util.Arrays.asList("food", "water", "summary", "move", "finish").contains(route)) route = "summary";
        String status = current ? summary.optString("goalStatus", "pending") : "pending";
        String label;
        switch (status) {
            case "achieved": label = "حقق الهدف"; break;
            case "over": label = "أعلى من الهدف"; break;
            case "review": label = "يحتاج مراجعة"; break;
            default: label = "اليوم مفتوح";
        }
        int streak = current ? summary.optInt("streak", 0) : 0;
        int level = current ? summary.optInt("level", 1) : 1;
        String goalText = current ? label + " · " + format("%d", streak) + " يوم · مستوى " + level : label;
        return new WidgetSummary(weightText, detail, netText, energy, stats, progress, net > 0.5, true, coach, route, goalText);
    }

    static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }
    private static String format(String pattern, Object... values) { return String.format(Locale.US, pattern, values); }
    static WidgetSummary empty() {
        return new WidgetSummary("سجّل وزنك", "افتح التطبيق للبدء", "صافي الطاقة", "", "", 0, false, false,
            "افتح التطبيق للبدء", "summary", "");
    }
}
