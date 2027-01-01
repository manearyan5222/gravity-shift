package com.aryanmane.gravityshift;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String APP_HOST = "gravityshift.local";
    private WebView webView;
    private BtGamepadBridge btBridge;
    private boolean isExiting = false;
    private OnBackInvokedCallback backInvokedCallback;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemUI();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#030712"));
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(true);
        }
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);

        final AssetManager assets = getAssets();
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return true;
                String scheme = uri.getScheme();
                String host = uri.getHost();
                // Allow only local app origin inside WebView; block arbitrary external redirects
                if ("https".equalsIgnoreCase(scheme) && APP_HOST.equalsIgnoreCase(host)) {
                    return false;
                }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && APP_HOST.equalsIgnoreCase(uri.getHost())) {
                    String path = uri.getPath();
                    if (path == null || path.equals("/") || path.isEmpty()) {
                        path = "/index.html";
                    }
                    // Reject path traversal or backslash tricks
                    if (path.contains("..") || path.contains("\\") || path.contains("\0") || !path.startsWith("/")) {
                        return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null, null);
                    }
                    String assetPath = "www" + path;
                    try {
                        InputStream stream = assets.open(assetPath);
                        String mime = guessMimeType(assetPath);
                        Map<String, String> headers = new HashMap<>();
                        headers.put("Cache-Control", "no-store");
                        headers.put("X-Content-Type-Options", "nosniff");
                        return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, stream);
                    } catch (IOException ignored) {
                        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }
        });

        webView.setWebChromeClient(new WebChromeClient());
        final SharedPreferences prefs = getSharedPreferences("gravity_shift_auth", Context.MODE_PRIVATE);
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void setOrientation(final String mode) {
                runOnUiThread(() -> {
                    if ("LANDSCAPE".equals(mode)) {
                        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                    } else if ("PORTRAIT".equals(mode)) {
                        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT);
                    } else {
                        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR);
                    }
                });
            }

            @JavascriptInterface
            public void saveSessionToken(final String token) {
                prefs.edit().putString("session_token", token == null ? "" : token).apply();
            }

            @JavascriptInterface
            public String getSessionToken() {
                return prefs.getString("session_token", "");
            }

            @JavascriptInterface
            public void clearSessionToken() {
                prefs.edit().remove("session_token").apply();
            }

            @JavascriptInterface
            public void setServerUrl(final String url) {
                prefs.edit().putString("server_url", url == null ? "" : url).apply();
            }

            @JavascriptInterface
            public String getServerUrl() {
                return prefs.getString("server_url", "http://10.0.2.2:8080");
            }

            @JavascriptInterface
            public void exitApp() {
                runOnUiThread(() -> exitAppImmediately());
            }
        }, "AndroidBridge");
        btBridge = new BtGamepadBridge(this, webView);
        webView.addJavascriptInterface(btBridge, "AndroidBtGamepad");
        setContentView(webView);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            backInvokedCallback = this::handleAndroidBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                backInvokedCallback
            );
        }
        webView.loadUrl("https://" + APP_HOST + "/index.html");
    }

    private String guessMimeType(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "application/javascript";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    private void hideSystemUI() {
        View decorView = getWindow().getDecorView();
        int flags = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN;
        decorView.setSystemUiVisibility(flags);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && !isExiting) {
            hideSystemUI();
            if (webView != null) {
                webView.evaluateJavascript(
                    "(function(){if(window.__gravityShiftGame&&window.__gravityShiftGame.onAppForeground){window.__gravityShiftGame.onAppForeground();}})()",
                    null
                );
            }
        } else if (!hasFocus && !isExiting && webView != null) {
            webView.evaluateJavascript(
                "(function(){if(window.__gravityShiftGame&&window.__gravityShiftGame.onAppBackground){window.__gravityShiftGame.onAppBackground();}})()",
                null
            );
        }
    }

    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (webView != null && !isExiting) {
            webView.evaluateJavascript(
                "(function(){if(window.__gravityShiftGame&&window.__gravityShiftGame.onAppBackground){window.__gravityShiftGame.onAppBackground();}})()",
                null
            );
        }
    }

    private long lastBackHandledAtMs = 0L;

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getKeyCode() == KeyEvent.KEYCODE_BACK && event.getAction() == KeyEvent.ACTION_DOWN) {
            handleAndroidBack();
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    private void handleAndroidBack() {
        long now = android.os.SystemClock.uptimeMillis();
        if (now - lastBackHandledAtMs < 140L) {
            return;
        }
        lastBackHandledAtMs = now;
        runOnUiThread(() -> {
            if (isExiting || webView == null) {
                exitAppImmediately();
                return;
            }
            String currentUrl = webView.getUrl();
            if (currentUrl != null && currentUrl.contains("bt_controller.html")) {
                if (btBridge != null) {
                    try {
                        btBridge.releaseAllInputs();
                        btBridge.stop();
                    } catch (Throwable ignored) {
                    }
                }
                webView.loadUrl("https://" + APP_HOST + "/index.html");
                return;
            }
            webView.evaluateJavascript(
                "(function(){ return Boolean(window.__gravityShiftGame && typeof window.__gravityShiftGame.handleBackNavigation === 'function' && window.__gravityShiftGame.handleBackNavigation()); })()",
                value -> {
                    if (!"true".equals(value)) {
                        exitAppImmediately();
                    }
                }
            );
        });
    }

    private void destroyWebView() {
        if (webView == null) return;
        try {
            webView.stopLoading();
            webView.onPause();
            webView.pauseTimers();
            webView.loadUrl("about:blank");
            webView.clearHistory();
            if (webView.getParent() instanceof ViewGroup) {
                ((ViewGroup) webView.getParent()).removeView(webView);
            }
            webView.removeAllViews();
            webView.destroy();
        } catch (Throwable ignored) {
        } finally {
            webView = null;
        }
    }

    private void exitAppImmediately() {
        if (isExiting) return;
        isExiting = true;
        if (btBridge != null) {
            try { btBridge.stop(); } catch (Throwable ignored) {}
        }
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (webView != null) {
            try {
                webView.evaluateJavascript(
                    "(function(){if(window.__gravityShiftGame&&window.__gravityShiftGame.shutdownForExit){window.__gravityShiftGame.shutdownForExit();}})()",
                    null
                );
            } catch (Throwable ignored) {
            }
        }
        // Give JS shutdown a brief tick to close sockets & audio, then destroy WebView, remove task, and exit process
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            destroyWebView();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                finishAndRemoveTask();
            } else {
                finish();
            }
            Process.killProcess(Process.myPid());
        }, 60);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (btBridge != null) {
            btBridge.releaseAllInputs();
        }
        if (webView != null && !isExiting) {
            webView.evaluateJavascript(
                "(function(){if(window.__gravityShiftGame&&window.__gravityShiftGame.onAppBackground){window.__gravityShiftGame.onAppBackground();}})()",
                null
            );
            webView.onPause();
            webView.pauseTimers();
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (webView != null && !isExiting) {
            webView.onPause();
            webView.pauseTimers();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null && !isExiting) {
            webView.onResume();
            webView.resumeTimers();
            webView.evaluateJavascript(
                "(function(){if(window.__gravityShiftGame&&window.__gravityShiftGame.onAppForeground){window.__gravityShiftGame.onAppForeground();}})()",
                null
            );
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == BtGamepadBridge.REQ_BT_PERMISSIONS && btBridge != null) {
            btBridge.onPermissionResult();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (btBridge != null && (requestCode == BtGamepadBridge.REQ_BT_ENABLE || requestCode == BtGamepadBridge.REQ_BT_DISCOVERABLE)) {
            btBridge.onActivityResult(requestCode);
        }
    }

    @Override
    protected void onDestroy() {
        if (btBridge != null) {
            btBridge.destroy();
            btBridge = null;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && backInvokedCallback != null) {
            try {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backInvokedCallback);
            } catch (Throwable ignored) {
            }
            backInvokedCallback = null;
        }
        destroyWebView();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        handleAndroidBack();
    }
}
