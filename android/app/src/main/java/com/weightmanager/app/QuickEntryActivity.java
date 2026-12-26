package com.weightmanager.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

/** Small window over the home screen. It runs the app's own forms, so rules live in one place. */
public class QuickEntryActivity extends Activity {
    private Store store;
    private WebScreen screen;

    static Intent intent(Context context, String route) {
        // The data URI keeps each route's PendingIntent distinct.
        return new Intent(context, QuickEntryActivity.class).setData(Uri.fromParts("quick", route, null))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_MULTIPLE_TASK);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        String route = getIntent().getData() == null ? "food" : getIntent().getData().getSchemeSpecificPart();
        store = new Store(this);
        screen = new WebScreen(this, new Bridge(), "?quick=" + Uri.encode(route), Color.TRANSPARENT, () -> { });
    }

    private final class Bridge extends StoreBridge {
        Bridge() { super(QuickEntryActivity.this, store); }
        @JavascriptInterface public void finish(String message) {
            runOnUiThread(() -> {
                if (!message.isEmpty()) Toast.makeText(getApplicationContext(), message, Toast.LENGTH_SHORT).show();
                finishAndRemoveTask();
            });
        }
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { finishAndRemoveTask(); }

    @Override protected void onDestroy() { screen.destroy(); store.close(); super.onDestroy(); }
}
