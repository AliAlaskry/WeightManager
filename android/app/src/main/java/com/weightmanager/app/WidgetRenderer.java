package com.weightmanager.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

/** RemoteViews rendering and navigation only. */
final class WidgetRenderer {
    private static final int[] BUTTONS = {R.id.widget_log, R.id.widget_food, R.id.widget_move,
        R.id.widget_water, R.id.widget_sleep, R.id.widget_measures, R.id.widget_summary};
    private static final String[] ROUTES = {"weight", "food", "move", "water", "sleep", "measures", "summary"};

    static RemoteViews render(Context context, WidgetSummary summary, Bundle options) {
        RemoteViews view = new RemoteViews(context.getPackageName(), R.layout.widget);
        view.setTextViewText(R.id.widget_weight, summary.weight);
        view.setTextViewText(R.id.widget_detail, summary.detail);
        view.setTextViewText(R.id.widget_net, summary.net);
        view.setTextColor(R.id.widget_net, summary.surplus ? 0xffefbc78 : 0xffffffff);
        view.setTextViewText(R.id.widget_energy, summary.energy);
        view.setTextViewText(R.id.widget_stats, summary.stats);
        view.setTextViewText(R.id.widget_goal, summary.goal);
        view.setTextViewText(R.id.widget_coach, "✦  " + summary.coach + "  ‹");
        Intent suggestion = new Intent(context, MainActivity.class)
            .setAction("com.weightmanager.app.WIDGET_" + summary.route)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        view.setOnClickPendingIntent(R.id.widget_coach, pending(context, 20, suggestion));
        view.setProgressBar(R.id.widget_progress, 100, summary.progress, false);
        int height = options == null ? 300 : options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 300);
        boolean compact = height < 310;
        view.setViewVisibility(R.id.widget_detail, compact ? View.GONE : View.VISIBLE);
        view.setViewVisibility(R.id.widget_stats, compact ? View.GONE : View.VISIBLE);
        view.setViewVisibility(R.id.widget_progress, summary.available ? View.VISIBLE : View.GONE);
        for (int i = 0; i < BUTTONS.length; i++) {
            Intent intent = new Intent(context, MainActivity.class)
                .setAction("com.weightmanager.app.WIDGET_" + ROUTES[i])
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            view.setOnClickPendingIntent(BUTTONS[i], pending(context, i + 1, intent));
        }
        view.setOnClickPendingIntent(R.id.widget_open, pending(context, 0,
            new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)));
        return view;
    }

    private static PendingIntent pending(Context context, int request, Intent intent) {
        return PendingIntent.getActivity(context, request, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
