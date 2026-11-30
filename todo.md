# FORTRESS V3.0 — points casino + exchange + APK

## 1. Ship the Android APK (fixes "app not activated")
- [x] Build APK (com.fortress.app v3.0.0) in sandbox
- [x] Commit + push `public/downloads/fortress-v3.apk` (7.2 MB)
- [x] Restore missing `mobile/android/.../res/values/strings.xml`
- [x] Verify live: `/downloads/fortress-v3.apk` → 200 `application/vnd.android.package-archive`
- [x] Verify `/download` page now shows «تنزيل APK» instead of «APK قيد البناء»

## 2. Points-only casino (no real money)
- [x] Confirm casino engine is points-only (6 provably-fair games, ledger, limits)
- [x] Enable by default: `DEFAULT_SETTINGS.casinoEnabled = true`
- [x] Relax gates in `/casino` + `/casino/[slug]` to redirect only when explicitly disabled
- [x] Verify live: `/casino` and `/casino/slots` render the lobby/game

## 3. Points → money exchange via FORTRESS
- [x] Confirm existing `POST /api/points/redeem` (100 pts = 1 EGP, min 5,000 pts)
- [x] Confirm wallet UI card: balance → EGP value → «حوّل … نقطة إلى … جنيه»
- [x] Confirm earnings ledger credits PAYABLE → withdrawable via payout flow
- [x] Rewrite obsolete "points are not money" copy in `points.ts` + footer

## 4. Verify production
- [x] Both Vercel projects READY on latest commit
- [x] `/`, `/casino`, `/casino/slots`, `/wallet`, `/download`, APK → 200
- [x] AI live: `/api/ai/chat` → `live:true`, provider Google Gemini
- [x] Auth-gated endpoints return 401 (redeem, casino bet)
- [x] `npx tsc --noEmit` clean
