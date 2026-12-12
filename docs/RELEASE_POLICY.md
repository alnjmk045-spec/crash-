# Release policy: one application id, two channels

The website ships one Android app, `com.fortress.app`, from two channels. The
package name is the same on purpose: a member who installs from the site and
later from a store has one app, not two, and keeps their data.

## The rule

1. **The restricted build goes only to a store that requires it.** The store
   build identifies itself as the Play variant, and the server refuses the
   casino, club, top-up, withdrawal, premium and offerwall routes to it (see
   `src/lib/app-variant.ts`). It exists because Google Play requires it and
   because APKPure's developer agreement warrants that submitted material
   carries no real-money gambling unless they expressly approve it. It is
   published nowhere else.
2. **Every other channel gets the unrestricted build.** The site download, and
   any other store that does not require the restriction.
3. **No channel ever publishes a lower versionCode than one already published
   for the same application id.** The direct channel is kept at or above the
   store channel, so a member who installed the restricted build can always
   upgrade to the full one. The reverse is impossible on Android: an in-place
   downgrade is refused, and there is no way back without uninstalling.

## What that means when building

| Channel | Command | versionCode |
| --- | --- | --- |
| Google Play / APKPure (restricted) | `./gradlew bundleRelease` (defaults) | `100` |
| Site download (unrestricted) | `./gradlew assembleRelease -PfortressVariant=web -PfortressVersionCode=101` | `101` |

The store build is the default so a careless build can never publish the
unrestricted app to a store by accident. The site build is the one that has to
be asked for by name.

Before publishing a site APK, two things move together in one release: the APK
under `public/downloads/`, and the update manifest the app reads at launch
(`/api/app/version`, stored under the `app.update` setting). An APK whose
manifest still points at the old number leaves installed apps on the old build,
and a manifest ahead of the APK offers an update that cannot be installed.
