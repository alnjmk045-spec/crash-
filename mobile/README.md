# FORTRESS — Android app

A thin, native Android shell around the deployed FORTRESS web app. The app does not bundle a
second copy of the front end: it loads `https://kemo-vip-predictor.vercel.app` in a hardened
`WebView`, then adds the pieces a browser cannot provide — push notifications, an in-app update
installer, and rewarded ads.

Everything the app shows is served by the same Next.js deployment, so a web release is
immediately live in the app without shipping a new APK.

## Layout

```
mobile/android/
├── build.gradle                  # root build script, AGP 8.5.2
├── settings.gradle               # single module: :app
├── gradle.properties             # AndroidX + JVM args
├── gradle/wrapper/               # Gradle 8.7 distribution descriptor
└── app/
    ├── build.gradle              # compileSdk 34, minSdk 23, targetSdk 34
    ├── proguard-rules.pro
    └── src/main/
        ├── AndroidManifest.xml
        ├── java/com/fortress/app/
        │   ├── MainActivity.java          # WebView host, file upload, back handling
        │   ├── FortressApplication.java   # app-wide init
        │   ├── FortressMessagingService.java # FCM push receiver
        │   └── ApkInstaller.java          # in-app APK update install
        └── res/                           # icons, splash, theme, strings
```

## Build

Requirements: JDK 17 and the Android SDK with platform 34 and build-tools 34.

```bash
cd mobile/android

# One-time: generate the wrapper scripts (the jar is not committed).
gradle wrapper --gradle-version 8.7

# Debug build
./gradlew assembleDebug
# → app/build/outputs/apk/debug/app-debug.apk

# Release build (unsigned unless a keystore is supplied)
./gradlew assembleRelease
```

### Signing a release

Signing is opt-in and never blocks a build. Supply a keystore through Gradle properties or
environment variables:

```bash
./gradlew assembleRelease \
  -PfortressKeystore=/path/to/fortress.jks \
  -PfortressStorePassword=... \
  -PfortressKeyAlias=fortress \
  -PfortressKeyPassword=...
```

The same values can be provided as `FORTRESS_KEYSTORE`, `FORTRESS_STORE_PASSWORD`,
`FORTRESS_KEY_ALIAS` and `FORTRESS_KEY_PASSWORD`. Without them the release APK is produced
unsigned, which is what CI uses for compile checks.

## Configuration

| Value | Where | Purpose |
| --- | --- | --- |
| `fortress_url` | `app/build.gradle` `resValue` | The site the WebView loads |
| `admob_app_id` | `app/build.gradle` `resValue` | AdMob application id |
| `rewarded_ad_unit` | `app/build.gradle` `resValue` | Rewarded ad unit |
| `fcm_api_key`, `fcm_app_id`, `fcm_sender_id`, `fcm_project_id` | Gradle properties `-Pfcm*` | Firebase push; empty disables push |

Push is optional. With the four FCM values empty the app builds and runs, and
`FortressMessagingService` simply never receives a token.

## Ads and store policy

The AdMob unit ids and the store-readiness notes live in
[`../docs/MOBILE_ADMOB.md`](../docs/MOBILE_ADMOB.md). That document covers the ad placement rules,
the rewarded-ad flow, and the checklist for a Play Store submission.

## Versioning

`versionCode` and `versionName` are set in `app/build.gradle`. Bump both for every store upload;
`versionCode` must increase monotonically.
