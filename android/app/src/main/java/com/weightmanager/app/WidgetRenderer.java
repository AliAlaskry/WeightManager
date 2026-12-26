package com.weightmanager.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Locale;

/** Draws a summary in the layout that fits the space. Every button logs in place; only the header opens the app. */
final class WidgetRenderer {
    /** Heights in dp from which a layout, or a part of it, fits. */
    private static final int MEDIUM = 140, LABELS = 166, LARGE = 250, MORE = 320;
    /** Below this width the shields give their place to the streak. */
    private static final int WIDE = 290;
    private static final int[] FORMS = {R.id.widget_food, R.id.widget_weight, R.id.widget_move, R.id.widget_sleep};
    private static final String[] ROUTES = {"food", "weight", "move", "sleep"};
    private static final int[] LABEL_VIEWS = {R.id.widget_food_label, R.id.widget_water_label, R.id.widget_walk_label, R.id.widget_weight_label};

    /** done is the action just taken on the widget, or a message about it; null for an ordinary refresh. */
    static RemoteViews render(Context context, WidgetSummary s, Bundle options, String done) {
        int height = options == null ? 0 : options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        if (height == 0) height = LABELS;
        int width = options == null ? WIDE : options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, WIDE);
        boolean shields = s.shields > 0 && width >= WIDE;
        RemoteViews view = new RemoteViews(context.getPackageName(), layout(height));
        String feedback = feedback(s, done);
        // Setting a view the chosen layout does not have is ignored.
        boolean over = s.remaining < 0;
        view.setTextViewText(R.id.widget_remaining, s.available ? number(Math.abs(s.remaining)) : "—");
        view.setTextViewText(R.id.widget_remaining_label, height < MEDIUM && feedback != null ? feedback : remainingLabel(s, height));
        int full = Math.max(1, s.target), eaten = s.available ? Math.max(0, Math.min(full, s.target - s.remaining)) : 0;
        view.setProgressBar(R.id.widget_ring, full, eaten, false);
        view.setProgressBar(R.id.widget_ring_over, full, full, false);
        view.setViewVisibility(R.id.widget_ring_over, over ? View.VISIBLE : View.GONE);
        view.setImageViewResource(R.id.widget_flame, s.calm || s.paused || s.streak == 0 ? R.drawable.widget_ic_flame_calm : R.drawable.widget_ic_flame);
        view.setTextViewText(R.id.widget_streak, days(s.streak));
        view.setViewVisibility(R.id.widget_shield, shields ? View.VISIBLE : View.GONE);
        view.setTextViewText(R.id.widget_shields, shields ? String.valueOf(s.shields) : "");
        view.setTextViewText(R.id.widget_status, feedback != null ? feedback : status(s));
        view.setViewVisibility(R.id.widget_undo, canUndo(done) ? View.VISIBLE : View.GONE);
        view.setOnClickPendingIntent(R.id.widget_undo, WidgetActionReceiver.intent(context, WidgetActionReceiver.UNDO));
        view.setTextViewText(R.id.widget_drunk_value, litres(s.water) + " لتر");
        view.setTextViewText(R.id.widget_minutes_value, s.minutes + " د");
        view.setTextViewText(R.id.widget_goals_value, s.dailyDone + " من " + s.dailyTotal);
        for (int label : LABEL_VIEWS) view.setViewVisibility(label, height >= LABELS ? View.VISIBLE : View.GONE);
        view.setViewVisibility(R.id.widget_more, height >= MORE ? View.VISIBLE : View.GONE);
        PendingIntent home = open(context, MainActivity.intent(context, "home"));
        view.setOnClickPendingIntent(R.id.widget_header, home);
        for (int i = 0; i < FORMS.length; i++)
            view.setOnClickPendingIntent(FORMS[i], s.available ? open(context, QuickEntryActivity.intent(context, ROUTES[i])) : home);
        // Before the first setup there is no day to add to.
        view.setOnClickPendingIntent(R.id.widget_water, s.available ? WidgetActionReceiver.intent(context, WidgetActionReceiver.WATER) : home);
        view.setOnClickPendingIntent(R.id.widget_walk, s.available ? WidgetActionReceiver.intent(context, WidgetActionReceiver.WALK) : home);
        return view;
    }
    private static int layout(int height) {
        return height >= LARGE ? R.layout.widget_large : height >= MEDIUM ? R.layout.widget_medium : R.layout.widget_small;
    }

    static String status(WidgetSummary s) {
        if (!s.available) return "افتح التطبيق مرة لتبدأ";
        if (s.paused) return "سلامتك، سلسلتك محفوظة";
        if (s.repair > 0) return "سجّل اليوم لترجع سلسلة " + s.repair;
        if (s.counted) return s.calm ? "رقمك محفوظ، وبكرة أحسن" : "اليوم اتحسب، أحسنت";
        if (s.current && !s.coach.isEmpty()) return s.coach;
        return s.streak > 0 ? "سجّل وجبتين لتكبر سلسلتك" : "ابدأ سلسلتك بوجبتين";
    }
    static String feedback(WidgetSummary s, String done) {
        if (WidgetActionReceiver.WATER.equals(done)) return "✓ كوب ماء · " + litres(s.water) + " لتر";
        if (WidgetActionReceiver.WALK.equals(done)) return "✓ مشي 10 د · اليوم " + s.minutes + " د";
        return done;
    }
    private static boolean canUndo(String done) {
        return WidgetActionReceiver.WATER.equals(done) || WidgetActionReceiver.WALK.equals(done);
    }
    static String remainingLabel(WidgetSummary s, int height) {
        if (!s.available) return height < MEDIUM ? "افتح التطبيق لتبدأ" : "سعرة";
        // The medium ring has room for a short word only.
        if (height >= MEDIUM && height < LARGE) return s.remaining >= 0 ? "متبقٍ لك" : "زيادة";
        return s.remaining >= 0 ? "سعرة متبقية" : "فوق هدفك";
    }
    static String days(int count) {
        return count == 1 ? "يوم واحد" : count == 2 ? "يومان" : count + (count >= 3 && count <= 10 ? " أيام" : " يوم");
    }
    private static String number(int value) { return String.format(Locale.US, "%,d", value); }
    private static String litres(double value) {
        return String.format(Locale.US, "%.2f", value).replaceAll("0+$", "").replaceAll("\\.$", "");
    }
    private static PendingIntent open(Context context, Intent intent) {
        return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private WidgetRenderer() { }
}
