package com.weightmanager.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import java.time.ZonedDateTime;

/** Redraws the widget when a new day starts, so it never waits for the app to be opened. */
final class WidgetClock {
    static final String NEW_DAY = "com.weightmanager.app.NEW_DAY";
    /** A small margin, so the date has surely changed when the widget is drawn. */
    private static final int MARGIN_SECONDS = 5;

    /** Called on every redraw: the same alarm is replaced, and one lost with a restart is set again. */
    static void schedule(Context context) {
        // Allowed while idle: an ordinary alarm would wait until the phone is used. No exact-alarm permission is needed.
        context.getSystemService(AlarmManager.class).setAndAllowWhileIdle(
            AlarmManager.RTC_WAKEUP, nextDay(ZonedDateTime.now()).toInstant().toEpochMilli(), intent(context));
    }
    static void cancel(Context context) { context.getSystemService(AlarmManager.class).cancel(intent(context)); }

    /** The first moments of the next date. Where the clock skips midnight, the day starts at its first real hour. */
    static ZonedDateTime nextDay(ZonedDateTime now) {
        return now.toLocalDate().plusDays(1).atStartOfDay(now.getZone()).plusSeconds(MARGIN_SECONDS);
    }
    private static PendingIntent intent(Context context) {
        return PendingIntent.getBroadcast(context, 43, new Intent(context, WeightWidget.class).setAction(NEW_DAY),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private WidgetClock() { }
}
