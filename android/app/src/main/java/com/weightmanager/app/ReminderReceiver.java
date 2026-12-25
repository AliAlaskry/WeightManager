package com.weightmanager.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

public class ReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        if (intent.getAction() != null) {
            if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction()) ||
                Intent.ACTION_TIME_CHANGED.equals(intent.getAction()) ||
                Intent.ACTION_TIMEZONE_CHANGED.equals(intent.getAction())) ReminderScheduler.schedule(context);
            return;
        }
        if (!ReminderScheduler.enabled(context) || !ReminderScheduler.notificationsAllowed(context)) return;
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
            != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        // Read the same local record. Avoid a reminder once two areas have been logged.
        Store store = new Store(context);
        try {
            String raw = store.read();
            if (raw.isEmpty()) return;
            JSONObject state = new JSONObject(raw);
            if (state.optJSONObject("settings") == null || state.optJSONObject("settings").optDouble("weight", 0) <= 0) return;
            JSONObject days = state.optJSONObject("days");
            JSONObject day = days == null ? null : days.optJSONObject(WidgetSummary.today());
            if (loggedAreas(day) >= 2) return;
        } catch (Exception ignored) { return; } finally { store.close(); }
        ReminderScheduler.createChannel(context);
        PendingIntent open = PendingIntent.getActivity(context, 42, new Intent(context, MainActivity.class)
            .setAction("com.weightmanager.app.WIDGET_inbox")
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new Notification.Builder(context, ReminderScheduler.CHANNEL)
            .setSmallIcon(R.drawable.ic_notification).setContentTitle("رفيق الوزن")
            .setContentText("دقيقة لتسجيل يومك؟ خطوة صغيرة تكفي للبدء.")
            .setContentIntent(open).setAutoCancel(true).build();
        try { context.getSystemService(NotificationManager.class).notify(41, notification); }
        catch (SecurityException ignored) { }
    }
    private static int loggedAreas(JSONObject day) {
        if (day == null) return 0;
        int count = 0;
        JSONArray meals = day.optJSONArray("meals");
        if (meals != null) for (int i = 0; i < meals.length(); i++) {
            JSONObject meal = meals.optJSONObject(i);
            JSONArray items = meal == null ? null : meal.optJSONArray("items");
            if (items != null && items.length() > 0) { count++; break; }
        }
        JSONArray moves = day.optJSONArray("activities");
        if (moves != null && moves.length() > 0) count++;
        if (day.optDouble("weight", 0) > 0 || day.optDouble("waist", 0) > 0) count++;
        if (day.optDouble("water", 0) > 0) count++;
        if (day.optDouble("sleep", 0) > 0) count++;
        return count;
    }
}
