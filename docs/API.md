# FORTRESS V3.0 — API Reference

All endpoints live under `/api`. Responses are JSON. Errors use a uniform shape:

```json
{ "error": "رسالة عربية", "code": "MACHINE_CODE" }
```

| Status | Meaning |
| --- | --- |
| 400 | Malformed JSON / missing field |
| 401 | No session or session revoked |
| 403 | Authenticated but lacks the permission |
| 404 | Resource not found |
| 409 | Conflict (duplicate username, already claimed) |
| 422 | Validation failed (zod) |
| 429 | Rate limited |
| 500 | Unhandled server error |

Sessions are carried in an **httpOnly, SameSite=Lax cookie** (`fortress_session`). No bearer tokens are
accepted from the client. Every mutating request is validated with zod and authorised server-side.

---

## 1. Auth

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | `{username, email, password, displayName, country?, language?, ref?}` | bcrypt hash, referral binding, records the first `LoginSession` with the connection's country. `country` is ISO 3166-1 alpha-2; unknown codes return `422 INVALID_COUNTRY` |
| POST | `/api/auth/login` | `{identifier, password, totp?}` | rate limited per IP+identifier, writes `LoginSession`, audits `LOGIN_FAILED` |
| POST | `/api/auth/logout` | — | revokes the current `LoginSession` |
| GET | `/api/auth/me` | — | current user, role, permissions, flags |
| POST | `/api/auth/forgot-password` | `{email}` | always 200 (no account enumeration) |
| POST | `/api/auth/reset-password` | `{token, password}` | single-use, expiring token |
| POST | `/api/auth/change-password` | `{current, next}` | revokes all other sessions |

## 2. Account

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/account/sessions` | active + revoked devices for the caller |
| DELETE | `/api/account/sessions/[id]` | revoke one device |
| POST | `/api/account/sessions` | `{others:true}` revoke every other device |
| GET | `/api/geo` | `{detected, flag, nameAr, nameEn, ip}` — country the connection resolves to (from `x-vercel-ip-country` / `cf-ipcountry`) and the host-masked IP. Used by signup to preselect the country and by settings to show declared-vs-detected |

## 3. Games & Casino

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| GET | `/api/games/catalog` | — | the 22-game registry with categories, rules, RTP, demo flags |
| POST | `/api/casino/bet` | `{game, bet, params}` | **the only way to play a chance game.** Server draws the outcome, debits and credits the PLAY ledger |
| GET | `/api/casino/state` | — | balances, limits, current seed hash |
| GET/POST | `/api/casino/seed` | `{clientSeed}` | rotate the client seed, reveal the previous server seed |
| POST | `/api/casino/blackjack` | `{action, handId?}` | stateful blackjack (hit/stand/double) |
| GET | `/api/casino/leaderboard` | — | top players by net points |
| POST | `/api/casino/daily` | — | legacy daily demo grant |

### Provably fair

Each round consumes a float stream from `HMAC_SHA256(serverSeed, clientSeed:nonce)`. The server stores
`serverSeedHash` before the round and reveals `serverSeed` on rotation. The client can therefore verify
that the outcome was fixed before the bet was placed.

### Skill games

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| POST | `/api/skill/start` | `{slug}` | issues a `SkillRun` token; the solution never leaves the server |
| POST | `/api/skill/submit` | `{runId, token, payload}` | server scores the run, caps the reward |

Limits: 120 points per run, 12 runs per game per day, 20-minute TTL.

## 4. Wallet & Rewards

Four independent ledgers: **PLAY**, **DEMO**, **REWARD**, **CASH**. They are never summed together.

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| GET | `/api/wallet` | — | all four balances + last entries + `cashEnabled:false` |
| POST | `/api/wallet/transfer` | `{from, to, amount}` | only between permitted ledgers, idempotent |
| POST | `/api/wallet/daily` | — | daily demo grant, capped at `MAX_DEMO_BALANCE` |
| GET | `/api/points` | — | points balance, VIP level, achievements, EGP conversion |
| POST | `/api/points/redeem` | `{amount}` | points → reward ledger |
| GET | `/api/referral` | — | code, invited count, earned points |

## 5. Sports (demo only)

| Method | Path | Body |
| --- | --- | --- |
| GET | `/api/sports` | — |
| POST | `/api/sports/predict` | `{eventId, pick, stake}` |

Stakes are debited from the **DEMO** ledger only. Settlement is server-side and admin-triggered.

## 6. Videos / Shorts

| Method | Path | Notes |
| --- | --- | --- |
| GET/POST | `/api/videos` | feed, upload metadata |
| GET | `/api/videos/[id]` | detail |
| POST | `/api/videos/[id]/like` · `/save` · `/view` · `/comments` | engagement, view qualification enforced |
| GET | `/api/feed` | personalised feed |
| GET | `/api/search?q=` | videos + users |

## 7. Support

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/support/tickets` | create ticket |
| GET | `/api/support/tickets` | caller's tickets |
| GET/POST | `/api/support/tickets/[id]` | conversation history, reply |
| POST | `/api/ai/chat` | assistant restricted to authorised platform facts |
| POST | `/api/ai/handoff` | escalate to a human ticket |

## 8. Admin

`/api/admin/[...path]` is a single permission-gated dispatcher. Every branch calls
`requirePermission(actor, '<perm>')` before touching the database, and every write calls `audit()`.

| Path (GET) | Permission | Returns |
| --- | --- | --- |
| `alerts` | `users.read` | items needing attention |
| `users` | `users.read` | search, roles, bans |
| `verifications` | `users.read` | KYC queue |
| `games` | `games.read` | rounds / wagered / payout per game |
| `casino` | `games.read` | 24h rounds, wagered, paid, hold, RTP |
| `providers` | `games.read` | providers, status, logs |
| `sports` | `games.read` | events + open predictions |
| `vip` | `users.read` | tiers + role counts |
| `wallets` | `users.read` | per-ledger totals, top balances |
| `transactions` | `users.read` | wallet + points ledgers |
| `withdrawals` | `payouts.review` | payouts, `withdrawalsEnabled:false` |
| `security` | `audit.read` | sessions, revocations, failed logins, devices |
| `audit` | `audit.read` | immutable audit log |
| `settings` | `settings.read` | platform settings |
| `revenue` | `settings.read` | revenue reports |

| Path (POST) | Permission | Body |
| --- | --- | --- |
| `wallets` | `users.write` | `{userId, kind:'DEMO'|'REWARD', amount, note}` |
| `sports` | `games.write` | `{action:'settle', eventId, homeScore, awayScore}` |
| `providers` | `games.write` | `{slug, action:'sync'|'check'}` |
| `vip` | `settings.write` | `{tiers}` |
| `settings` | `settings.write` | `{key, value}` |

RBAC has 24 permissions. A root admin bypasses every check. Audit rows are append-only; the UI exposes
no delete path.

## 9. Platform

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | liveness + DB ping |
| GET | `/api/platform/flags` | feature flags (casino, games, videos, sports, withdrawals) |
| GET | `/api/notifications` | notification centre |
| POST | `/api/notifications/subscribe` | web-push subscription |

---

## Error codes (selection)

`BAD_CREDENTIALS`, `RATE_LIMITED`, `SESSION_REVOKED`, `FORBIDDEN`, `INSUFFICIENT_BALANCE`,
`BAD_BET_TYPE`, `BAD_MINES_PICKS`, `BAD_KENO_NUMBER`, `BAD_SICBO_TOTAL`, `BAD_POKER_BET`,
`DAILY_CAP_REACHED`, `DEMO_CAP_REACHED`, `WITHDRAWALS_DISABLED`, `SKILL_RUN_EXPIRED`.
