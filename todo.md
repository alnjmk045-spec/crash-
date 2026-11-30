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
- [ ] Deploy to Vercel + push branch
