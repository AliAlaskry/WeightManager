package com.weightmanager.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import java.util.Arrays;
import java.util.List;

public class ReminderReceiver extends BroadcastReceiver {
    private static final List<String> RESCHEDULE = Arrays.asList(
        Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED);

    @Override public void onReceive(Context context, Intent intent) {
        if (intent.getAction() != null) {
            if (RESCHEDULE.contains(intent.getAction())) ReminderScheduler.schedule(context);
            return;
        }
        if (!ReminderScheduler.enabled(context) || !ReminderScheduler.notificationsAllowed(context)) return;
        WidgetSummary summary = WidgetSummary.load(context);
        if (!due(summary)) return;
        ReminderScheduler.createChannel(context);
        PendingIntent open = PendingIntent.getActivity(context, 42, MainActivity.intent(context, "food"),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new Notification.Builder(context, ReminderScheduler.CHANNEL)
            .setSmallIcon(R.drawable.ic_notification).setContentTitle(title(summary))
            .setContentText("سجّل وجبتين ويومك يتحسب، دقيقة واحدة تكفي.")
            .setContentIntent(open).setAutoCancel(true).build();
        try { context.getSystemService(NotificationManager.class).notify(41, notification); }
        catch (SecurityException permissionRemoved) { /* The user turned notifications off meanwhile. */ }
    }
    /** Quiet while sick, once the day counts, and before the first use. */
    static boolean due(WidgetSummary s) { return s.available && !s.paused && !s.counted; }

    static String title(WidgetSummary s) {
        if (s.repair > 0) return "سلسلة " + s.repair + " يوم ممكن ترجع";
        return s.streak > 0 ? "🔥 سلسلتك " + s.streak + " يوم مستنياك" : "رفيق الوزن";
    }
}
