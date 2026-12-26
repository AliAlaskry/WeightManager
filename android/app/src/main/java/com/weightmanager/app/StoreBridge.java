package com.weightmanager.app;

import android.app.Activity;
import android.webkit.JavascriptInterface;

/** Storage available to every page. Read errors reach the page, so it never mistakes them for a new user. */
class StoreBridge {
    protected final Activity activity;
    private final Store store;

    StoreBridge(Activity activity, Store store) { this.activity = activity; this.store = store; }

    @JavascriptInterface public String read() { return store.read(); }
    @JavascriptInterface public String backups() { return store.backups(); }
    @JavascriptInterface public String readBackup(String slot) { return store.readBackup(slot); }
    @JavascriptInterface public boolean keepBackup(String slot) {
        try { store.keepBackup(slot); return true; } catch (RuntimeException e) { return false; }
    }
    @JavascriptInterface public boolean write(String json) {
        try { store.write(json); } catch (RuntimeException e) { return false; }
        activity.runOnUiThread(() -> WeightWidget.refresh(activity));
        return true;
    }
}
