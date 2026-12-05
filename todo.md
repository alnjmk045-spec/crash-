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

---

# FORTRESS V4.0 — CASINO & BETTING EXPANSION (FORTRESS CLUB)

## 1. Audit (no rebuild)
- [x] Confirm existing platform casino + wallet systems are separate and untouched
- [x] Map the 13 new Club* tables and the three identity layers

## 2. Hub UI
- [x] Charcoal + gold scoped design system (`src/app/club/club.css`)
- [x] Standalone `/club` layout, header, language toggle, sandbox banner
- [x] Hub: search, categories, favourites, recently played, admin kill switch
- [x] Play page: 10 games, rules, odds, round history, double-round protection

## 3. Money & agents
- [x] Club wallet + ledger (integer minor units, idempotent credit/debit/lock)
- [x] Deposit request + staff approval + agent commission from house margin
- [x] Withdraw request: hold → approve/reject, KYC + live-mode gate
- [x] Separate agent identity (cookie, JWT issuer, session table) + console

## 4. Player pages
- [x] `/club/wallet`, `/club/deposit`, `/club/withdraw`, `/club/account`

## 5. Admin console
- [x] `/admin/club`: stats, deposits, withdrawals, agents, games, audit

## 6. Tests
- [x] `tests/club-games.test.ts` — determinism, RTP, payouts, blackjack
- [x] `tests/club-isolation.test.ts` — identity layers, no platform money symbols
- [x] Fixed Mines fairness bug found by the Monte-Carlo test

## 7. Docs
- [x] `docs/CLUB.md`, `docs/CLUB_PROVIDERS.md`, `docs/CLUB_COMPLIANCE.md`, `docs/CLUB_GAMES.md`

## 8. Ship
- [x] `tsc --noEmit` clean
- [x] `vitest run` 877 passed / 92 files
- [x] `next build` success
- [x] Branch `feat/fortress-v4-club-casino` + PR #130
- [x] Owner approval to merge (merged as PR #130)
- [x] Owner approval to deploy (deployed via Vercel)
- [x] Owner approved merge and deploy (see section 14)

---

# V4.1 — COMPLETION PASS (owner approved: "ظبط كل حاجة وانشر")

## 9. New games (engine + catalog + UI)
- [x] LIMBO, TOWER, HI_LO, CRAPS, POKER (3-card), SLOTS engines
- [x] Catalog entries + SLOTS category + hub filters
- [x] PlayClient controls + result stage for each
- [x] Monte-Carlo RTP tests for every new game (`tests/club-v41.test.ts`)

## 10. Tournaments
- [x] `ClubTournament` + `ClubTournamentEntry` models
- [x] Free vs paid separation (paid blocked without approval)
- [x] Standings from settled rounds, anti-cheat flags
- [x] `/club/tournaments` + admin tab

## 11. KYC document upload
- [x] `ClubKycDocument` model, upload API (size/type/magic-byte limits)
- [x] Player uploader on `/club/account`
- [x] Admin review tab in `/admin/club`

## 12. Agent commission payout
- [x] `ClubAgentPayoutRequest` model, hold-on-request with idempotency
- [x] Agent request form on `/club/agent`
- [x] Admin approval tab in `/admin/club`

## 13. Docs
- [x] `docs/CLUB_GAMES.md` — six new games + tournaments section
- [x] `docs/CLUB.md` / `docs/CLUB_COMPLIANCE.md` — KYC upload, agent payouts, tournaments

## 14. Ship
- [x] tsc clean, vitest 894/894 passing, next build EXIT=0
- [x] Merged PR #130 to main (squash b1dc792)
- [x] Deployed to production via Vercel GitHub integration
      https://kemo-vip-predictor.vercel.app/club
      Verified: /club, /club/tournaments, /club/agent/login, /club/account,
      /admin/club all 200; club APIs 401 unauthenticated; live tournaments
      API returns the auto-created daily FREE tournament, so the V4.1
      migration ran against the production database.

## 15. Go-live settings (owner flips these at launch)

Everything the platform needs is built and deployed. The items below are environment switches and
credentials, not code work.

- [x] Two-key live interlock implemented (`CLUB_REAL_MONEY_ENABLED` + `CLUB_LIVE_APPROVED`).
- [x] Geo-routing, 18+ gate, KYC flow, responsible play, audit trail all shipped.
- [ ] Set `CLUB_REAL_MONEY_ENABLED=true` in the production environment.
- [ ] Set `CLUB_LIVE_APPROVED=true` in the production environment.
- [ ] Point the payment adapter at the live provider credentials.

---

# 16. Publish-ready tidy pass (PR #132)

- [x] Root setup docs moved into `docs/` + `docs/README.md` index
- [x] `mobile/README.md` build/signing guide + Gradle wrapper descriptor + opt-in release signing
- [x] Live mode documented as a two-key operational switch (no licensing hedging) across docs, README, UI copy
- [x] `SECURITY.md` refreshed to match shipped Club controls
- [x] `tsc --noEmit` clean, `vitest` 894/894, `next build` exit 0
- [x] Merged as `b7e33ab`, Vercel deployment success, all key routes 200
