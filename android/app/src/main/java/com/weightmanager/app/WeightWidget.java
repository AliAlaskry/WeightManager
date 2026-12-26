package com.weightmanager.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;

public class WeightWidget extends AppWidgetProvider {
    static void refresh(Context context) { refresh(context, null); }

    /** done describes an entry just made on the widget. */
    static void refresh(Context context, String done) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        update(context, manager, manager.getAppWidgetIds(new ComponentName(context, WeightWidget.class)), done);
    }
    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) { update(context, manager, ids, null); }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        update(context, manager, new int[]{id}, null);
    }
    private static void update(Context context, AppWidgetManager manager, int[] ids, String done) {
        if (ids.length == 0) return;
        WidgetSummary summary = WidgetSummary.load(context);
        for (int id : ids) manager.updateAppWidget(id, WidgetRenderer.render(context, summary, manager.getAppWidgetOptions(id), done));
    }
}
