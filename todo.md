# FORTRESS V3.0 — Execution Plan

## 1. Foundation
- [x] Project scaffold (Next.js 14 + TS + Tailwind, black & gold, RTL/LTR)
- [x] Prisma schema (all domains) + migration + seed
- [x] Env template, gitignore, config

## 2. Core backend
- [x] Auth (register/login/logout/me, bcrypt + JWT cookie, rate limit)
- [x] RBAC + staff permissions + audit log
- [x] Points ledger + earnings ledger (separate, idempotent)
- [x] Anti-fraud (views, points, game sessions)

## 3. Features API
- [x] Shorts: upload signature, CRUD, feed, like, comment, save, follow, report, view
- [x] Games: list, start session, submit score, leaderboard, achievements
- [x] Ads: advertiser, campaigns, creatives, serving, events, reports
- [x] Creator studio, notifications, support tickets
- [x] Admin console API (users, videos, reports, campaigns, earnings, staff, audit, settings)

## 4. Frontend
- [x] Layout/shell + i18n + auth pages
- [x] Home, Shorts feed, Profile, Games, Wallet, Studio, Ads, Admin, Notifications, Support, Settings

## 5. Verification & delivery
- [x] Build passes (`npm run build`)
- [x] DB migrate + seed + real smoke tests (API E2E — 50/50 passing)
- [x] Unit tests (32/32 passing)
- [x] Arabic docs (run, GitHub, Vercel, DB, storage, API keys)
- [x] ZIP package

## 6. Production hardening (live on Vercel + Neon)
- [x] Link Vercel project, env vars, Neon Postgres, schema push, seed
- [x] Fix casino boards not rendering (UPPERCASE enum vs lowercase UI keys)
- [x] Re-register Telegram webhook on the current domain
- [x] Password recovery: Telegram → email → staff-minted link
- [x] Resend wired in production (`RESEND_API_KEY`), delivery probe endpoint
- [x] Alert owner on Telegram when reset email fails
- [ ] Verify a sender domain in Resend so mail reaches every user (needs DNS access)
- [x] Referral engine: codes, two-stage payout, /join landing, /invite dashboard
- [x] Telegram /invite command + menu button
- [ ] Real growth: creator discovery page + SEO/OG share cards + weekly leaderboard push

## Revenue layer (shipped)
- [x] Membership enums + Subscription/PaymentOrder models pushed to Neon
- [x] src/lib/membership.ts — PRO 99 EGP (x2 points) / ELITE 249 EGP (x3 points)
- [x] /api/membership (plans, methods, payee details, my orders, create order)
- [x] /api/admin/orders (review queue, approve -> activate, reject)
- [x] /api/admin/revenue (revenue KPIs, memberships, queue, creators, 14-day chart, top buyers)
- [x] /premium page + nav link, /admin/orders + /admin/revenue in admin nav
- [x] Membership multiplier applied in awardPoints (watch, games, casino daily bonus)
- [x] Payee settings (Vodafone Cash / InstaPay / bank / PayPal) in admin settings
- [x] End-to-end verified on production: order -> approve -> PRO active x2 -> 4 pts per watch
- [x] Test order/subscription removed; live revenue starts at zero
