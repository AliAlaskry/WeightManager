package com.weightmanager.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;

public class WeightWidget extends AppWidgetProvider {
    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        update(context, manager, manager.getAppWidgetIds(new ComponentName(context, WeightWidget.class)));
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        update(context, manager, ids);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        update(context, manager, new int[]{id});
    }

    private static void update(Context context, AppWidgetManager manager, int[] ids) {
        if (ids.length == 0) return;
        Store store = new Store(context);
        WidgetSummary summary;
        try {
            summary = WidgetSummary.from(store.read(), WidgetSummary.today());
        } catch (Exception invalidData) {
            summary = WidgetSummary.empty();
        } finally {
            store.close();
        }
        for (int id : ids) {
            manager.updateAppWidget(id, WidgetRenderer.render(context, summary, manager.getAppWidgetOptions(id)));
        }
    }
}
