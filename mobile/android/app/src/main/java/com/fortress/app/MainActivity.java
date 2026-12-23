package com.fortress.app;

import android.annotation.SuppressLint;
import android.os.Bundle;
import android.util.Log;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.OnUserEarnedRewardListener;
import com.google.android.gms.ads.rewarded.RewardItem;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.gms.ads.rewarded.ServerSideVerificationOptions;

import org.json.JSONObject;

/**
 * FORTRESS Android shell.
 *
 * Loads the production web app in a WebView and exposes `window.FortressAds`,
 * a tiny bridge that shows a Google AdMob **rewarded** ad. Points are never
 * granted here: the ad carries a signed `custom_data` token, Google calls the
 * server-side verification endpoint on the website, and only that callback
 * credits the user's balance.
 */
public class MainActivity extends AppCompatActivity {

    private static final String TAG = "FortressAds";

    /** Server-side marker for the Google Play build (see src/lib/app-variant.ts). */
    private static final String PLAY_VARIANT_UA_TOKEN = "FortressPlay/";

    private WebView webView;
    private RewardedAd rewardedAd;
    private boolean loadingAd = false;
    private String pendingCustomData = null;

    private String adUnitId;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Swap the cold-start splash theme for the real one before the window
        // is created, so the brand mark shows then fades into the WebView.
        setTheme(R.style.Theme_Fortress);
        super.onCreate(savedInstanceState);

        adUnitId = getString(R.string.rewarded_ad_unit);

        FrameLayout root = new FrameLayout(this);
        root.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        webView = new WebView(this);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        String ua = s.getUserAgentString() + " FortressApp/4.0";
        if ("play".equals(getString(R.string.fortress_variant))) {
            ua += " " + PLAY_VARIANT_UA_TOKEN + "1.0";
        }
        s.setUserAgentString(ua);

        webView.addJavascriptInterface(new AdsBridge(), "FortressAds");
        webView.addJavascriptInterface(new AppBridge(), "FortressApp");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Keep the app's own domain inside the app; everything else opens
                // in the user's browser.
                String host = request.getUrl().getHost();
                String appHost = android.net.Uri.parse(getString(R.string.fortress_url)).getHost();
                if (host != null && appHost != null && host.equalsIgnoreCase(appHost)) return false;
                try {
                    startActivity(new android.content.Intent(
                            android.content.Intent.ACTION_VIEW, request.getUrl()));
                } catch (Exception ignored) {
                }
                return true;
            }
        });

        webView.setWebChromeClient(new android.webkit.WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, android.webkit.ValueCallback<android.net.Uri[]> callback,
                                             FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), 7002);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }

            @Override
            public void onPermissionRequest(final android.webkit.PermissionRequest request) {
                // Only grant the microphone, and only to the app's own site.
                final String appHost = android.net.Uri.parse(getString(R.string.fortress_url)).getHost();
                final String reqHost = request.getOrigin() == null ? null : request.getOrigin().getHost();
                if (appHost == null || reqHost == null || !appHost.equalsIgnoreCase(reqHost)) {
                    request.deny();
                    return;
                }
                boolean wantsAudio = false;
                for (String r : request.getResources()) {
                    if (android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) wantsAudio = true;
                }
                if (!wantsAudio) {
                    request.deny();
                    return;
                }
                runOnUiThread(() -> {
                    if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    } else {
                        pendingAudioRequest = request;
                        requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, 7003);
                    }
                });
            }
        });

        root.addView(webView);
        setContentView(root);

        webView.loadUrl(getString(R.string.fortress_url));

        setupPush();
        handleOpenIntent(getIntent());

        MobileAds.initialize(this, status -> {
            Log.d(TAG, "MobileAds initialized: " + status.getAdapterStatusMap().keySet());
            loadRewardedAd();
        });
    }

    private android.webkit.ValueCallback<android.net.Uri[]> fileCallback;
    private android.webkit.PermissionRequest pendingAudioRequest;

    @Override
    protected void onActivityResult(int requestCode, int resultCode, android.content.Intent data) {
        if (requestCode == 7002) {
            if (fileCallback != null) {
                fileCallback.onReceiveValue(android.webkit.WebChromeClient.FileChooserParams.parseResult(resultCode, data));
                fileCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 7003 && pendingAudioRequest != null) {
            boolean granted = grantResults.length > 0 && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED;
            if (granted) pendingAudioRequest.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else pendingAudioRequest.deny();
            pendingAudioRequest = null;
        }
    }

    /** Asks for notification permission (Android 13+) and fetches the FCM token. */
    private void setupPush() {
        try {
            if (android.os.Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 7001);
            }
            if (!FortressApplication.firebaseReady(this)) return;
            com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
                if (t.isSuccessful() && t.getResult() != null) {
                    getSharedPreferences(FortressMessagingService.PREFS, MODE_PRIVATE).edit().putString("fcm_token", t.getResult()).apply();
                }
            });
        } catch (Throwable ignored) {
        }
    }

    private void handleOpenIntent(android.content.Intent intent) {
        if (intent == null || webView == null) return;
        String u = intent.getStringExtra("open_url");
        if (u == null || u.isEmpty()) return;
        String base = getString(R.string.fortress_url);
        if (u.startsWith("/")) webView.loadUrl(base + u);
    }

    @Override
    protected void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleOpenIntent(intent);
    }


    /**
     * Bridge exposed as `window.FortressApp`.
     *
     * The Play build deliberately has no installUpdate() and no APK updater:
     * an app distributed by Google Play must not download and install its own
     * updates, and it holds no REQUEST_INSTALL_PACKAGES permission to do it.
     * Play delivers updates itself.
     */
    private class AppBridge {
        @JavascriptInterface
        public boolean isApp() {
            return true;
        }

        @JavascriptInterface
        public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "3.0.0";
            }
        }

        /** Current FCM token ("" when push is not configured in this build). */
        @JavascriptInterface
        public String getPushToken() {
            return FortressMessagingService.savedToken(MainActivity.this);
        }
    }

    /** Bridge object exposed to the web page as `window.FortressAds`. */
    private class AdsBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public void showRewarded(String customData) {
            pendingCustomData = customData;
            runOnUiThread(() -> {
                if (rewardedAd != null) {
                    presentRewardedAd(customData);
                } else {
                    loadRewardedAd();
                }
            });
        }
    }

    private void loadRewardedAd() {
        if (loadingAd || rewardedAd != null) return;
        loadingAd = true;

        RewardedAd.load(this, adUnitId, new AdRequest.Builder().build(),
                new RewardedAdLoadCallback() {
                    @Override
                    public void onAdLoaded(@NonNull RewardedAd ad) {
                        loadingAd = false;
                        rewardedAd = ad;
                        Log.d(TAG, "rewarded ad loaded");
                        if (pendingCustomData != null) {
                            String data = pendingCustomData;
                            pendingCustomData = null;
                            presentRewardedAd(data);
                        }
                    }

                    @Override
                    public void onAdFailedToLoad(@NonNull LoadAdError error) {
                        loadingAd = false;
                        rewardedAd = null;
                        Log.w(TAG, "rewarded load failed: " + error.getMessage());
                        pendingCustomData = null;
                        callJs("__fortressAdFailed",
                                "تعذّر تحميل الإعلان (" + error.getCode() + ") — حاول لاحقًا.");
                    }
                });
    }

    private void presentRewardedAd(String customData) {
        if (rewardedAd == null) {
            loadRewardedAd();
            return;
        }

        rewardedAd.setServerSideVerificationOptions(
                new ServerSideVerificationOptions.Builder()
                        .setCustomData(customData)
                        .build());

        rewardedAd.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                rewardedAd = null;
                callJs("__fortressAdClosed", "{}");
                loadRewardedAd();
            }

            @Override
            public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                rewardedAd = null;
                callJs("__fortressAdFailed",
                        "تعذّر عرض الإعلان (" + adError.getCode() + ") — حاول لاحقًا.");
                loadRewardedAd();
            }
        });

        rewardedAd.show(this, new OnUserEarnedRewardListener() {
            @Override
            public void onUserEarnedReward(@NonNull RewardItem rewardItem) {
                Log.d(TAG, "user earned reward: " + rewardItem.getAmount() + " " + rewardItem.getType());
                callJs("__fortressAdReward", "{}");
            }
        });
    }

    /** Calls `window.<fn>(<json>)` inside the WebView. */
    private void callJs(String fn, String payload) {
        if (webView == null) return;
        String script = "window." + fn + " && window." + fn + "(" + JSONObject.quote(payload) + ");";
        webView.post(() -> webView.evaluateJavascript(script, null));
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("FortressAds");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
