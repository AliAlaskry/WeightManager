package com.weightmanager.app;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

/** One-tap entries: kept at once without opening a window, and shown on the widget with an undo. */
public class WidgetActionReceiver extends BroadcastReceiver {
    static final String WATER = "water", WALK = "walk", UNDO = "undo";

    static PendingIntent intent(Context context, String action) {
        // The data URI keeps each action's PendingIntent distinct.
        Intent intent = new Intent(context, WidgetActionReceiver.class).setData(Uri.fromParts("widget", action, null));
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override public void onReceive(Context context, Intent intent) {
        String action = intent.getData() == null ? "" : intent.getData().getSchemeSpecificPart();
        String done;
        try (Store store = new Store(context)) {
            switch (action) {
                case UNDO: done = store.removeLastEntry() ? "تم التراجع" : "اتسجل في التطبيق، عدّله من هناك"; break;
                case WATER: case WALK: store.addEntry(action); done = action; break;
                default: return;
            }
        } catch (RuntimeException failed) { done = "تعذر الحفظ، حاول من التطبيق"; }
        WeightWidget.refresh(context, done);
    }
}
