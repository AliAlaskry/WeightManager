package com.weightmanager.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Build;
import android.view.WindowInsets;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.webkit.*;
import android.net.Uri;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView web;
    private Store store;
    private String pendingExport;
    private int pendingReminderHour, pendingReminderMinute;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
        store = new Store(this);
        WeightWidget.refresh(this);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public void onPageFinished(WebView v, String url) { handleWidgetIntent(); }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "Native");
        FrameLayout viewport = new FrameLayout(this);
        viewport.setBackgroundColor(0xfff3f6f3);
        viewport.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            }
            return insets;
        });
        viewport.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(viewport);
        web.loadUrl("file:///android_asset/index.html");
    }
    private void handleWidgetIntent() {
        String action = getIntent().getAction();
        if (action != null && action.startsWith("com.weightmanager.app.WIDGET_") && web != null) {
            String route = action.substring("com.weightmanager.app.WIDGET_".length());
            if (java.util.Arrays.asList("weight","food","move","water","sleep","measures","summary","inbox","finish").contains(route))
                web.evaluateJavascript("openFromWidget(" + JSONObject.quote(route) + ")", null);
            getIntent().setAction(null);
        }
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleWidgetIntent();
    }
    public final class Bridge {
        @JavascriptInterface public String read() { return store.read(); }
        @JavascriptInterface public void shareText(String text) {
            if (text == null || text.length() > 2000) return;
            runOnUiThread(() -> {
                Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(send, "مشاركة بطاقة التقدم"));
            });
        }
        @JavascriptInterface public String reminderSettings() { return ReminderScheduler.settings(MainActivity.this).toString(); }
        @JavascriptInterface public void setReminder(boolean enabled, int hour, int minute) {
            runOnUiThread(() -> {
                pendingReminderHour = hour; pendingReminderMinute = minute;
                if (enabled && Build.VERSION.SDK_INT >= 33 &&
                    checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 43);
                    return;
                }
                configureReminder(enabled, hour, minute);
            });
        }
        @JavascriptInterface public boolean pinWidget() {
            android.appwidget.AppWidgetManager manager = android.appwidget.AppWidgetManager.getInstance(MainActivity.this);
            if (!manager.isRequestPinAppWidgetSupported()) return false;
            runOnUiThread(() -> manager.requestPinAppWidget(
                new android.content.ComponentName(MainActivity.this, WeightWidget.class), null, null));
            return true;
        }
        @JavascriptInterface public boolean write(String json) {
            try {
                store.write(json);
                runOnUiThread(() -> WeightWidget.refresh(MainActivity.this));
                return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void exportJson(String json) {
            runOnUiThread(() -> {
                pendingExport = json;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json")
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE, "weightmanager-backup.json");
                startActivityForResult(i, 10);
            });
        }
        @JavascriptInterface public void importJson() {
            runOnUiThread(() -> startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .setType("application/json").addCategory(Intent.CATEGORY_OPENABLE), 11));
        }
    }
    private void configureReminder(boolean enabled, int hour, int minute) {
        if (enabled) ReminderScheduler.createChannel(this);
        boolean allowed = !enabled || ReminderScheduler.notificationsAllowed(this);
        ReminderScheduler.configure(this, enabled && allowed, hour, minute);
        if (web != null) web.evaluateJavascript("onReminderResult(" + (enabled && !allowed ? "false" : "true") + ")", null);
    }
    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == 43) {
            boolean granted = results.length > 0 && results[0] == android.content.pm.PackageManager.PERMISSION_GRANTED;
            if (granted) configureReminder(true, pendingReminderHour, pendingReminderMinute);
            else {
                ReminderScheduler.configure(this, false, pendingReminderHour, pendingReminderMinute);
                if (web != null) web.evaluateJavascript("onReminderResult(false)", null);
            }
        }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try {
            if (request == 10 && pendingExport != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    out.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                }
                pendingExport = null;
            } else if (request == 11) {
                StringBuilder b = new StringBuilder();
                try (BufferedReader r = new BufferedReader(new InputStreamReader(getContentResolver().openInputStream(uri), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = r.readLine()) != null) {
                        b.append(line);
                        if (b.length() > 16000000) throw new IOException("File too large");
                    }
                }
                new JSONObject(b.toString());
                web.evaluateJavascript("receiveBackup(" + JSONObject.quote(b.toString()) + ")", null);
            }
        } catch (Exception e) {
            web.evaluateJavascript("alert('تعذر قراءة أو حفظ النسخة')", null);
        }
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("goBack()", result -> { if (!"true".equals(result)) super.onBackPressed(); });
    }
    @Override protected void onDestroy() { store.close(); super.onDestroy(); }
}
