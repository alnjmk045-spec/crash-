package com.fortress.app;

import android.app.Application;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.os.Build;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;

/** Starts Firebase from build-time values (no google-services plugin) and creates the notification channel. */
public class FortressApplication extends Application {
    public static final String CHANNEL_ID = "fortress_default";

    @Override
    public void onCreate() {
        super.onCreate();
        try {
            String appId = getString(R.string.fcm_app_id);
            String apiKey = getString(R.string.fcm_api_key);
            if (!appId.isEmpty() && !apiKey.isEmpty() && FirebaseApp.getApps(this).isEmpty()) {
                FirebaseApp.initializeApp(this, new FirebaseOptions.Builder()
                        .setApplicationId(appId)
                        .setApiKey(apiKey)
                        .setGcmSenderId(getString(R.string.fcm_sender_id))
                        .setProjectId(getString(R.string.fcm_project_id))
                        .build());
            }
        } catch (Throwable ignored) {
        }
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "FORTRESS", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("الرسائل وطلبات السحب والتنبيهات");
            ch.enableVibration(true);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    public static boolean firebaseReady(android.content.Context c) {
        try {
            return !c.getString(R.string.fcm_app_id).isEmpty() && !FirebaseApp.getApps(c).isEmpty();
        } catch (Throwable t) {
            return false;
        }
    }
}
