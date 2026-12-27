package com.weightmanager.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import java.util.Arrays;
import java.util.List;

public class WeightWidget extends AppWidgetProvider {
    /** Moments after which another date may apply, or the alarm for the next day may be gone. */
    private static final List<String> DATE_EVENTS = Arrays.asList(WidgetClock.NEW_DAY, Intent.ACTION_BOOT_COMPLETED,
        Intent.ACTION_MY_PACKAGE_REPLACED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED);

    @Override public void onReceive(Context context, Intent intent) {
        if (DATE_EVENTS.contains(intent.getAction())) refresh(context);
        else super.onReceive(context, intent);
    }
    @Override public void onDisabled(Context context) { WidgetClock.cancel(context); }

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
        WidgetClock.schedule(context);
        WidgetSummary summary = WidgetSummary.load(context);
        for (int id : ids) manager.updateAppWidget(id, WidgetRenderer.render(context, summary, manager.getAppWidgetOptions(id), done));
    }
}
