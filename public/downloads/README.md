# APK drop folder

Place the built Android package here as **fortress-v3.apk**:

    public/downloads/fortress-v3.apk

The `/download` page checks this file with a HEAD request. As soon as it exists
the download button becomes active — no code change needed.

To build it, see `mobile/android/` and `.github/workflows/android.yml`
(needs to be added manually — the bot token lacks `workflows` permission).

You can also point the page at an external URL by setting:

    NEXT_PUBLIC_APK_URL=https://.../fortress-v3.apk
