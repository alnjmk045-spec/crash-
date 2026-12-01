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
# FORTRESS V3.0 — Master spec build

## 0. Audit
- [x] Inspect existing repo (206 files, 27k LOC): auth, videos, wallet, points, 6 casino games, admin, support
- [x] Identify gaps vs master spec (sports, 16 extra games, providers, 4 ledgers, account center, admin sections)

## 1. Data model
- [x] Extend CasinoGameKind (8 new games) + migration SQL
- [x] WalletAccount / WalletEntry (DEMO, REWARD, CASH) + RewardEntry
- [x] SportsEvent / SportsPrediction (demo-only)
- [x] Provider / ProviderGame / ProviderLog
- [x] LoginSession (devices + login history)
- [x] SkillRun (server-issued skill sessions)

## 2. Core libraries
- [x] Game registry (22 games, categories, rules, tutorials, demo flags)
- [x] Casino math for Mines, Wheel, Keno, Baccarat, Sic Bo, American Roulette, Number Challenge, Dice Arena
- [x] Wallet service (4 ledgers, no mixing, audited transfers)
- [x] Sports service (demo stake, server settlement)
- [x] Provider adapter layer + demo adapter
- [x] Skill session service (server validation for Sudoku/Trivia, capped rewards)

## 3. API
- [x] /api/casino/play (new games)
- [x] /api/wallet, /api/wallet/transfer, /api/wallet/daily
- [x] /api/sports, /api/sports/predict
- [x] /api/skill/start, /api/skill/submit
- [x] /api/account/sessions (+ revoke)
- [x] /api/games/catalog
- [x] admin: providers, sports, wallets, vip, transactions

## 4. UI
- [x] Shell: Home / Sports / Casino / Videos / Rewards / Account + collapsible desktop sidebar
- [x] Casino hub with Classic / Modern / Skill categories
- [x] 8 new casino game clients (bilingual, sound/animation toggles, history, rules, demo)
- [x] 8 skill games (Chess, Checkers, Dominoes, Sudoku, Trivia, Memory, Reaction, Puzzle)
- [x] Sports lobby + demo betslip
- [x] Rewards center
- [x] Account hub + transactions + security
- [x] Admin pages: games, casino, providers, sports, vip, wallets, transactions, withdrawals, security

## 5. Docs & QA
- [x] docs/API.md, docs/SECURITY.md, docs/DEPLOY.md, README update
- [x] vitest for new math + wallet + registry
- [x] tsc --noEmit (clean) + next build
- [x] Deploy to Vercel + push branch

## 6. Country + flags + real IP (latest request)
- [x] src/lib/countries.ts — 150-country registry, flag emoji from ISO code, AR/EN names
- [x] src/lib/geo.ts — edge-header country detection + host-masked IP
- [x] Profile.country at signup; LoginSession.ipMasked migration
- [x] /api/geo endpoint (detected country + masked IP)
- [x] Register page: flag picker + detected-country notice + IP
- [x] Settings: flag picker + detected country
- [x] Flags on account hub, public profile, account security
- [x] Admin users: declared vs actual country + mismatch badge + IP
- [x] Admin security: per-session country, declared country, IP, mismatch
- [x] tests/countries.test.ts (17 tests) + tsc + next build

## 7. Production verification — country/flags/IP (2026-11-30)
- [x] `vercel.json` build now runs `prisma migrate deploy` with 6 retries (advisory-lock safe)
- [x] Migration `20261206000000_country_flags` applied in production (`LoginSession.ipMasked` + 2 indexes)
- [x] `listSessions` returns `ipMasked` (was missing → account/security showed no IP)
- [x] Settings page uses the searchable `CountrySelect` + shows the connection country/IP
- [x] Account header renders the flag pill; public profile `/u/[username]` renders it too
- [x] Admin users table renders the "الدولة / الاتصال" cell (header previously had no matching cell)
- [x] Register records the first `LoginSession` so real country + masked IP exist from minute one
- [x] Login route uses `detectCountry()` (Vercel → Cloudflare → generic header fallback)
- [x] Verified in production: declared SA + actual US → red "مخالف" badge, `52.12.117.x`
- [x] Verified `POST /api/auth/register` with `country: "ZZ"` → `422 INVALID_COUNTRY`
