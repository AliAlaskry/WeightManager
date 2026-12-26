package com.weightmanager.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Build;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/** A locked-down WebView showing the bundled page, inset from system bars and the keyboard. */
final class WebScreen {
    private static final String PAGE = "file:///android_asset/index.html";
    private final WebView web;
    private boolean ready;

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    WebScreen(Activity activity, Object bridge, String query, int background, Runnable onReady) {
        web = new WebView(activity);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return true; }
            @Override public void onPageFinished(WebView view, String url) { ready = true; onReady.run(); }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(bridge, "Native");
        web.setBackgroundColor(background);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) activity.getWindow().setDecorFitsSystemWindows(false);
        FrameLayout frame = new FrameLayout(activity);
        frame.setBackgroundColor(background);
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return insets;
            android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            return WindowInsets.CONSUMED;
        });
        frame.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        activity.setContentView(frame);
        web.loadUrl(PAGE + query);
    }

    /** Runs script only once the page has loaded. */
    void run(String script) { if (ready) web.evaluateJavascript(script, null); }

    /** Lets the page close its top layer; otherwise runs the fallback. */
    void back(Runnable fallback) {
        if (!ready) { fallback.run(); return; }
        web.evaluateJavascript("App.goBack()", result -> { if (!"true".equals(result)) fallback.run(); });
    }

    void destroy() { web.destroy(); }
}
