# The Google Play build

Two products come out of this repo:

| | website + sideloaded APK | Google Play build |
|---|---|---|
| package | `com.fortress.app` | `com.fortress.app` |
| artefact | APK on `/download` | AAB, uploaded to Play Console |
| targetSdk | 34 | **36** (Play requires 36 for new apps since 2026-08-31) |
| variant | `web` | `play` (UA token `FortressPlay/`) |
| casino, club | yes | no, refused server-side |
| buy points with money | yes | no, refused server-side |
| points → EGP → payout | yes | no, refused server-side |
| APK self-update | yes | no, and no `REQUEST_INSTALL_PACKAGES` |

## How the variant is recognised

The Play build appends `FortressApp/4.0 FortressPlay/1.0` to its WebView user
agent (`mobile/android/.../MainActivity.java`). Every request it makes carries
it: the first document, RSC payloads for client navigation, API calls, deep
links and notification targets. `src/lib/app-variant.ts` holds the single list
of paths the Play variant may not reach; `src/middleware.ts` enforces it before
any page or route handler runs, so a typed URL, a bookmark or a crafted fetch
gets the same answer as a tapped link.

A separate Vercel project can also be pinned to the variant with
`FORTRESS_APP_VARIANT=play`; the main site never sets it.

## What is refused in the Play build

- Gambling: `/casino`, `/club`, `/api/casino`, `/api/club`
- Money in: `/topup`, `/premium`, `/promotions`, `/boost`, `/advertise`,
  `/contest`, `/affiliate`, `/partner`, `/offers-wall` and their APIs,
  `/api/store/orders`
- Money out: `/withdraw`, `/api/points/redeem`, `/api/earnings`
- The app itself: `/download`, `/downloads/*` (the APK and `version.json`),
  `/api/app/version`, `/api/admin/app-update`

Pages answer with a real 404; API routes with
`404 {"ok":false,"error":{"code":"PLAY_VARIANT_BLOCKED"}}`.
`/clubs` (paid clubs, points only) and `/store` (points items) stay.

## Build the AAB

```bash
cd mobile/android
export ANDROID_HOME=/path/to/sdk          # platform 36 + build-tools 36
export FORTRESS_UPLOAD_KEYSTORE=/path/to/upload.jks
export FORTRESS_UPLOAD_STORE_PASSWORD=...
export FORTRESS_UPLOAD_KEY_ALIAS=fortress
export FORTRESS_UPLOAD_KEY_PASSWORD=...
./gradlew bundleRelease                   # app/build/outputs/bundle/release/app-release.aab
```

The upload key is the key whose certificate is registered in Play Console.
Play App Signing keeps the app signing key on Google's side; it is never in
this repo. Reusing the existing release keystore as the upload key is allowed
and is what the first build did; a dedicated upload key can be generated later
and reset in Play Console.

The Play build cannot install over the sideloaded APK (different signature), so
a tester who has the sideloaded version must uninstall it first.

## Store listing items that live in code

- **Account deletion:** `/account/delete` inside the app (Account → Delete
  account) and the same URL on the website. A 14-day cooling-off applies and
  the member can cancel before it runs.
- **Privacy policy:** `/privacy`, linked from the account page and the footer,
  reachable signed out.
- **Community rules (UGC):** the sheet in `src/components/UgcTermsGate.tsx`
  shows on first launch in the Play build, and the posting endpoints refuse
  with `UGC_TERMS_REQUIRED` until it is accepted (`src/lib/ugc-terms.ts`).
  Reporting exists for chats and content; blocking exists per user.
- **Ads:** AdMob rewarded only, credited through server-side verification.
  Adsterra and the external offerwall are not part of the Play build.
- **Target audience:** 18+. Points are entertainment rewards with no cash
  value in this build, and the UI says so wherever it used to mention EGP.

## Known gaps before submitting

1. A signed-in walk of the variant has not been run against a live instance
   with a database. The gate itself is proven (see the branch's tests and the
   404 evidence), but the walk through wallet, promotions, messages and the
   WebView still has to be done on a preview deployment.
2. Data safety form, content rating, app-access credentials and the tester
   list are Play Console work, not repo work.
3. `NEXT_PUBLIC_APK_URL` and the download page stay as they are for the
   website; the Play build never renders them.
