# FORTRESS V3.0 — Upgrade Sprint

## 1. Brand & Splash
- [x] Generate premium app icon and export all Android mipmap sizes + web icons
- [x] Build animated premium splash/loading screen (network-aware progress)
- [x] Wire splash into root layout + upgrade loading.tsx

## 2. Casino Expansion
- [x] Create 100+ game catalog (real provider names, categories, artwork data, engines)
- [x] Build procedural premium game thumbnails (unique art per game)
- [x] Rebuild /casino lobby: search, categories, providers, favorites, popular/new/recommended
- [x] Update /casino/[slug] to resolve catalog games and theme the playable engine

## 3. Video & Performance
- [x] Fix shorts player: only active video plays/audio, others pause
- [x] Performance polish

## 4. App / APK
- [x] Download page: install/cancel sheet + PWA install + direct APK trigger
- [x] Android: splash theme, app icon, in-app APK update installer
- [x] GitHub Actions workflow to build APK and publish to public/downloads

## 5. Telegram Bot
- [x] Expand commands, menus, deep links, better UX
- [x] Register command list in setup script

## 6. Ship
- [x] Typecheck + build
- [x] Commit, push branch, open PR
- [x] Deploy to Vercel

## 7. Brand visibility fix (post-deploy)
- [x] Add favicon.ico (was 404 — browser tab had no icon)
- [x] Replace generic SVG header logo with the real gold shield icon
- [x] Add mask-icon + full icon set in metadata
- [x] Brighten procedural game art + gold inset border
- [x] Redeploy to production and verify visually

## 8. Real playable slots (per-game identity)
- [x] Replace 3-reel toy engine with 5x3 / 10-payline engine + scatter
- [x] Calibrate RTP to ~94.9% via Monte-Carlo sim
- [x] Per-slug deterministic theme (symbols, frame, crest, bonus feature)
- [x] Build SlotMachine UI: staggered reels, paylines, win glow, celebrations, turbo, autoplay
- [x] Deploy to production
- [x] Verify a real spin end-to-end in the browser (API, animation, payout, balance)
- [x] Commit + push slot engine work to feat/fortress-v3-upgrade
