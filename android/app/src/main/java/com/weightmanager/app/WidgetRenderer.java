package com.weightmanager.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Locale;

/** Draws a summary for the space available. Every button logs in place; only the header opens the app. */
final class WidgetRenderer {
    private static final int TALL = 150, TALLER = 205;
    private static final int[] BUTTONS = {R.id.widget_food, R.id.widget_water, R.id.widget_walk, R.id.widget_weight,
        R.id.widget_move, R.id.widget_sleep};
    private static final String[] ROUTES = {"food", "water+", "walk10", "weight", "move", "sleep"};

    static RemoteViews render(Context context, WidgetSummary s, Bundle options) {
        RemoteViews view = new RemoteViews(context.getPackageName(), R.layout.widget);
        int height = options == null ? 0 : options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        if (height == 0) height = TALL;
        view.setTextViewText(R.id.widget_streak, (s.calm || s.paused ? "✨ " : "🔥 ") + s.streak);
        view.setTextViewText(R.id.widget_status, status(s));
        view.setTextViewText(R.id.widget_shields, s.shields > 0 ? "🛡 " + s.shields : "");
        view.setTextViewText(R.id.widget_remaining, remaining(s));
        view.setTextViewText(R.id.widget_goals, "أهداف " + s.dailyDone + "/" + s.dailyTotal + " · +" + s.todayXp + " XP");
        view.setTextViewText(R.id.widget_water, "💧\nكوب ماء" + (s.water > 0 ? " " + litres(s.water) : ""));
        int eaten = Math.max(0, s.target - s.remaining);
        view.setProgressBar(R.id.widget_progress, Math.max(1, s.target), Math.min(eaten, Math.max(1, s.target)), false);
        view.setViewVisibility(R.id.widget_day, s.available && height >= TALL ? View.VISIBLE : View.GONE);
        view.setViewVisibility(R.id.widget_more, height >= TALLER ? View.VISIBLE : View.GONE);
        for (int i = 0; i < BUTTONS.length; i++)
            view.setOnClickPendingIntent(BUTTONS[i], open(context, QuickEntryActivity.intent(context, ROUTES[i])));
        view.setOnClickPendingIntent(R.id.widget_header, open(context, MainActivity.intent(context, "home")));
        return view;
    }

    static String status(WidgetSummary s) {
        if (!s.available) return "افتح التطبيق مرة لتبدأ";
        if (s.paused) return "سلامتك، سلسلتك محفوظة";
        if (s.repair > 0) return "سجّل اليوم لترجع سلسلة " + s.repair;
        if (s.counted) return s.calm ? "رقمك محفوظ، وبكرة أحسن" : "اليوم اتحسب، أحسنت";
        if (s.current && !s.coach.isEmpty()) return s.coach;
        return s.streak > 0 ? "سجّل وجبتين لتكبر سلسلتك" : "ابدأ سلسلتك بوجبتين";
    }
    static String remaining(WidgetSummary s) {
        return s.remaining >= 0 ? "متبقٍ لك " + number(s.remaining) + " سعرة" : "فوق هدفك بـ " + number(-s.remaining);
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
