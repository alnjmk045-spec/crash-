# FORTRESS V3.0 — Security & Responsible Gaming

This document describes what is actually implemented in the codebase. It separates **shipped
controls** from **integrations that depend on an external provider**, and states plainly which
switches are on and which are off.

---

## 1. Authentication

- Passwords are hashed with **bcrypt** (cost 10+). Plaintext is never logged or stored.
- Sessions are **JWT (HS256) inside an httpOnly, Secure, SameSite=Lax cookie**, signed with
  `AUTH_SECRET`. The client never receives a token it can read.
- Every session is mirrored in `LoginSession` as a **SHA-256 hash of the token** plus user agent, hashed
  IP and country. `getCurrentUser()` rejects a cookie whose hash is revoked, so "log out everywhere"
  really ends the session server-side. The raw IP is never stored: `LoginSession` keeps an HMAC
  (`ipHash`) plus a host-masked address (`ipMasked`, e.g. `82.14.33.x`), and the connection's country
  comes from the edge header. A member's self-declared `Profile.country` is compared with that
  detected country on the admin users and security screens, where a mismatch is flagged in red.
  works immediately rather than at token expiry.
- `SESSION_TTL` defaults to 7 days. Password change revokes all other sessions.
- Login is rate limited per IP **and** per identifier (`RateLimit` table). Failures write
  `AuditAction.LOGIN_FAILED`.
- Password reset tokens are single-use and expiring; `forgot-password` always returns 200 to prevent
  account enumeration.

### Two-factor authentication

The schema and UI surface exist (`/account/security` shows the 2FA card), but TOTP verification is **not
yet enforced**. It is marked "coming soon" rather than pretending to work.

## 2. Authorisation

- **RBAC with 24 permissions** (`src/lib/rbac.ts`). Roles: `ROOT_ADMIN`, `ADMIN`, `MODERATOR`,
  `SUPPORT`, `CREATOR`, `USER`, `STAFF`.
- Every admin API branch calls `requirePermission(actor, '<perm>')` **before** any database read or
  write. A root admin bypasses checks; nobody else does.
- Ownership checks are explicit: a user may only read/write their own wallet, sessions, tickets and
  profile. Admin overrides require a specific permission and are audited.
- `AuditLog` is append-only. There is no delete endpoint and no UI path to modify a row.

## 3. Input handling

- **zod** validates every request body and query parameter; unknown shapes are rejected with 422.
- Prisma uses parameterised queries exclusively — no string-concatenated SQL.
- React escapes by default; the only `dangerouslySetInnerHTML` uses are static legal copy.
- Uploads are signed server-side (Cloudinary) with short-lived signatures; the secret never reaches the
  browser.
- Rate limiting is applied to login, registration, password reset, bets, comments, tickets and the AI
  assistant.

## 4. Money and game integrity

This is the core of the platform's trust model:

1. **The client never decides an outcome.** All chance results are produced by
   `src/lib/casino/*` on the server from a CSPRNG-seeded HMAC stream. The browser only renders the
   result it is given.
2. **The client never decides a balance.** Balances are derived from ledger rows. `applyEntry()` writes
   a `WalletEntry` with `balanceAfter`, an idempotency key and a reference, inside a transaction.
3. **Four ledgers never mix.** `PLAY`, `DEMO`, `REWARD`, `CASH` have separate accounts, separate
   entries and separate UI. `transfer()` only allows explicitly whitelisted pairs.
4. **Provably fair.** `serverSeedHash` is committed before the round; `serverSeed` is revealed on
   rotation, so a player can recompute every outcome.
5. **Skill games are server-scored.** `SkillRun` keeps the solution server-side; submission is scored
   server-side with a per-run cap (120 pts), a daily run cap (12) and a 20-minute TTL.
6. **No fabricated money.** `cashEnabled`, `payoutsEnabled` and `withdrawalsEnabled` are hard-coded
   `false`. There is no deposit, no withdrawal and no "simulate payout" path anywhere in the code.

## 5. Fraud and abuse monitoring

- View farming: `isQualifiedView` / `looksLikeViewFarming` gate video rewards on watch duration,
  per-IP and per-device buckets (`hashIp`, `viewerKey`, `bucketFor`).
- Reward caps: daily point caps per game, per-run caps for skill games, demo balance ceiling.
- Admin alerts surface failed logins, bans, wallet adjustments and settings changes.
- `AuditAction` covers `LOGIN_FAILED`, `USER_BAN`, `WALLET_ADJUST`, `SETTINGS_UPDATE`,
  `PROVIDER_SYNC`, `VIP_UPDATE` and the rest of the administrative surface.

## 6. Secrets

- All secrets live in environment variables; `.env` is git-ignored and `.env.example` ships with
  placeholders only.
- No secret is referenced from a `NEXT_PUBLIC_*` variable except the public app URL and name.
- Provider API keys are stored server-side and are never returned by any endpoint. The admin provider
  page shows status, not credentials.

## 7. Responsible gaming

Implemented:

- **Demo-first design.** Every game defaults to the demo ledger; the cash ledger is frozen.
- **Limits surfaced in the UI.** Each game shows min/max stake and the published RTP.
- **No guaranteed-win language.** VIP multipliers apply to *earned points*, never to game outcomes, and
  the VIP page says so explicitly.
- **Transparency.** RTP, house edge and the "hold is not guaranteed profit" caveat are shown on the
  admin casino page.
- **Age and legal copy** on `/terms`, `/privacy` and `/disclaimer`.

**Shipped in FORTRESS CLUB (V4.1):** self-exclusion periods, deposit limits, loss limits,
session-time reminders, reality checks, geo-blocking by jurisdiction, and identity/KYC
verification with a staff review queue. See `docs/CLUB_COMPLIANCE.md` for the enforcement points.

## 8. What is explicitly disabled

| Capability | State | Why |
| --- | --- | --- |
| Real-money deposits | off until the live flags are set | two-key interlock, see `CLUB_COMPLIANCE.md` |
| Real-money withdrawals | off until the live flags are set | requires `kycStatus = VERIFIED` and live mode |
| Cash wagering | off | cash ledger frozen in the platform wallet |
| External game providers | demo adapter only | 16 original games run in-house |
| Sportsbook | demo ledger only | out of scope for V4.1 |
| 2FA enforcement | optional per user | TOTP implemented, see `ADMIN_2FA.md` |
| KYC / identity verification | upload + staff review queue | documents validated and audited |

## 9. Reporting a vulnerability

Email `security@fortress.example` with reproduction steps. Do not open a public issue. We aim to
acknowledge within 72 hours.

## 10. Operational checklist before launch

1. Rotate `AUTH_SECRET`, database credentials and every provider key.
2. Enable `Secure` cookies and HSTS at the edge (already set in production config).
3. Configure automated PostgreSQL backups with point-in-time recovery and test a restore.
4. Wire error monitoring (Sentry or equivalent) and alert on 5xx rate and failed-login spikes.
5. Run `npm test` and `next build` in CI on every pull request.
6. Review `/terms`, `/privacy`, `/disclaimer` and the responsible-gaming copy for the target market.
7. Set `CLUB_REAL_MONEY_ENABLED=true` and `CLUB_LIVE_APPROVED=true` to turn on real-money play.
