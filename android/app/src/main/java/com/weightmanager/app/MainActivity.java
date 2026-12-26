package com.weightmanager.app;

import android.Manifest;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** Hosts the full application and the system dialogs it needs. */
public class MainActivity extends Activity {
    private static final int EXPORT = 10, IMPORT = 11, NOTIFICATIONS = 43;
    private static final int MAX_IMPORT_BYTES = 32_000_000;
    private static final String ROUTE = "route";
    private WebScreen screen;
    private Store store;
    private String pendingExport;
    private int pendingHour, pendingMinute;

    static Intent intent(Context context, String route) {
        return new Intent(context, MainActivity.class).setAction("com.weightmanager.app.OPEN_" + route).putExtra(ROUTE, route)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    @SuppressWarnings("deprecation")
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        store = new Store(this);
        screen = new WebScreen(this, new Bridge(), "", 0xfff1f5f2, this::openRequestedRoute);
        WeightWidget.refresh(this);
    }
    @Override protected void onResume() { super.onResume(); screen.run("App.resume()"); }

    private void openRequestedRoute() {
        String route = getIntent().getStringExtra(ROUTE);
        if (route == null) return;
        getIntent().removeExtra(ROUTE);
        screen.run("App.open(" + JSONObject.quote(route) + ")");
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        openRequestedRoute();
    }

    private final class Bridge extends StoreBridge {
        Bridge() { super(MainActivity.this, store); }
        @JavascriptInterface public String reminderSettings() { return ReminderScheduler.settings(activity).toString(); }
        @JavascriptInterface public void setReminder(boolean enabled, int hour, int minute) {
            runOnUiThread(() -> requestReminder(enabled, hour, minute));
        }
        @JavascriptInterface public boolean pinWidget() {
            AppWidgetManager manager = AppWidgetManager.getInstance(activity);
            if (!manager.isRequestPinAppWidgetSupported()) return false;
            runOnUiThread(() -> manager.requestPinAppWidget(new ComponentName(activity, WeightWidget.class), null, null));
            return true;
        }
        @JavascriptInterface public void exportJson(String json) {
            runOnUiThread(() -> {
                pendingExport = json;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json")
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE, "weightmanager-backup.json"), EXPORT);
            });
        }
        @JavascriptInterface public void importJson() {
            runOnUiThread(() -> startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .setType("application/json").addCategory(Intent.CATEGORY_OPENABLE), IMPORT));
        }
    }

    private void requestReminder(boolean enabled, int hour, int minute) {
        pendingHour = hour;
        pendingMinute = minute;
        if (enabled && Build.VERSION.SDK_INT >= 33
            && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATIONS);
        else configureReminder(enabled);
    }
    private void configureReminder(boolean enabled) {
        if (enabled) ReminderScheduler.createChannel(this);
        boolean allowed = !enabled || ReminderScheduler.notificationsAllowed(this);
        ReminderScheduler.configure(this, enabled && allowed, pendingHour, pendingMinute);
        screen.run("App.reminderResult(" + allowed + ")");
    }
    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request != NOTIFICATIONS) return;
        boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        if (granted) { configureReminder(true); return; }
        ReminderScheduler.configure(this, false, pendingHour, pendingMinute);
        screen.run("App.reminderResult(false)");
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        try {
            if (request == EXPORT && pendingExport != null) export(data.getData());
            else if (request == IMPORT) screen.run("App.receiveBackup(" + JSONObject.quote(readText(data.getData())) + ")");
        } catch (IOException | RuntimeException e) {
            screen.run("App.notice('تعذر قراءة أو حفظ الملف')");
        }
    }
    private void export(Uri target) throws IOException {
        try (OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
            if (out == null) throw new IOException("No output");
            out.write(pendingExport.getBytes(StandardCharsets.UTF_8));
        }
        pendingExport = null;
        screen.run("App.notice('تم حفظ النسخة')");
    }
    private String readText(Uri source) throws IOException {
        try (InputStream in = getContentResolver().openInputStream(source)) {
            if (in == null) throw new IOException("No input");
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            byte[] buffer = new byte[16_384];
            for (int count; (count = in.read(buffer)) > 0; ) {
                bytes.write(buffer, 0, count);
                if (bytes.size() > MAX_IMPORT_BYTES) throw new IOException("File too large");
            }
            return bytes.toString(StandardCharsets.UTF_8.name());
        }
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { screen.back(super::onBackPressed); }

    @Override protected void onDestroy() { screen.destroy(); store.close(); super.onDestroy(); }
}
