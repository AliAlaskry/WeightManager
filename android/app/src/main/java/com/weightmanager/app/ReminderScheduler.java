package com.weightmanager.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.Calendar;
import org.json.JSONObject;

/** Optional, inexact daily reminder. Preferences contain scheduling settings only. */
final class ReminderScheduler {
    static final String CHANNEL = "daily_checkin";
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("reminder", Context.MODE_PRIVATE); }
    static boolean enabled(Context c) { return prefs(c).getBoolean("enabled", false); }
    static JSONObject settings(Context c) {
        JSONObject result = new JSONObject();
        try {
            result.put("enabled", enabled(c) && notificationsAllowed(c));
            result.put("hour", prefs(c).getInt("hour", 19));
            result.put("minute", prefs(c).getInt("minute", 0));
        } catch (Exception ignored) { }
        return result;
    }
    static boolean notificationsAllowed(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (!nm.areNotificationsEnabled()) return false;
        NotificationChannel channel = nm.getNotificationChannel(CHANNEL);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }
    static void configure(Context c, boolean enabled, int hour, int minute) {
        prefs(c).edit().putBoolean("enabled", enabled).putInt("hour", Math.max(0, Math.min(23, hour)))
            .putInt("minute", Math.max(0, Math.min(59, minute))).apply();
        schedule(c);
    }
    static void schedule(Context c) {
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        PendingIntent intent = PendingIntent.getBroadcast(c, 41, new Intent(c, ReminderReceiver.class),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.cancel(intent);
        if (!enabled(c) || !notificationsAllowed(c)) return;
        Calendar next = Calendar.getInstance();
        next.set(Calendar.HOUR_OF_DAY, prefs(c).getInt("hour", 19));
        next.set(Calendar.MINUTE, prefs(c).getInt("minute", 0));
        next.set(Calendar.SECOND, 0); next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis()) next.add(Calendar.DAY_OF_YEAR, 1);
        alarms.setInexactRepeating(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), AlarmManager.INTERVAL_DAY, intent);
    }
    static void createChannel(Context c) {
        c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(
            CHANNEL, "تذكير تسجيل اليوم", NotificationManager.IMPORTANCE_DEFAULT));
    }
}
