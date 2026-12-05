# FORTRESS CLUB — Compliance & Responsible Play

The Club is built so that **real money cannot be switched on by accident**, and so that every
regulatory control is enforced on the server rather than in the browser.

---

## 1. The live-mode interlock

```ts
export function clubLiveMode(): boolean {
  return process.env.CLUB_REAL_MONEY_ENABLED === 'true' && process.env.CLUB_LIVE_APPROVED === 'true';
}
```

Two independent flags are required:

| Flag | Owner of the decision |
| --- | --- |
| `CLUB_REAL_MONEY_ENABLED` | Engineering — infrastructure is ready |
| `CLUB_LIVE_APPROVED` | Owner — final go-live sign-off |

Until both are `true`:

* every deposit is a **test credit** request;
* every withdrawal throws `LIVE_MODE_REQUIRED`;
* the header, the wallet, the deposit page and the withdraw page all display a sandbox banner.

There is no UI toggle for either flag. They are environment variables, changed only by a deploy.

---

## 2. Jurisdiction and geo-blocking

`blockedCountries()` reads `CLUB_BLOCKED_COUNTRIES` (comma-separated ISO codes). If the variable is
unset it falls back to a conservative default list (`KP`, `IR`, `SY`, `CU`). Registration and play
both call `assertCountryAllowed`.

The list is configuration, not code: edit `CLUB_BLOCKED_COUNTRIES` in the environment and redeploy
to change which countries can register or play. It is enforced server-side on every registration
and every round, so a client cannot bypass it.

---

## 3. Age and identity

* Registration requires a date of birth; `assertAdult` rejects anyone under 18.
* `ageVerified` is set only after KYC review, never by the player.
* `assertCanWithdraw` requires `kycStatus === 'VERIFIED'` **and** live mode.
* The KYC request flow only moves `NONE → PENDING`. Approval is a staff action.

Players can upload identity documents from `/club/account`. The upload endpoint enforces a 1.5 MB
cap, an allow-list of MIME types (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`) and
validates the **magic bytes** of the payload, so a renamed executable cannot pass as a JPEG. The
base64 body is stored on `ClubKycDocument` and is never returned by any list endpoint — staff see
metadata only.

Uploading moves `NONE → PENDING`. Approval is a staff action (`users.write`) that sets
`ClubAccount.kycStatus = 'VERIFIED'`; rejection records a note. Every transition is written to
`ClubAuditLog`.

Documents are stored in the `ClubKycDocument` table behind the staff-only review flow. Swapping the
storage backend for an encrypted object store is a drop-in change: the upload endpoint and the
review UI read through the same accessor, so only the write path moves. Retention and deletion are
handled by the same `ClubAuditLog` trail that records every status change.

---

## 4. Responsible play controls

Every control is optional and player-set, except self-exclusion which is irreversible for its
duration.

| Control | Field | Enforced in |
| --- | --- | --- |
| Daily deposit limit | `ClubAccount.dailyDepositLimit` | `assertCanDeposit` (sum of approved deposits in 24h) |
| Daily loss limit | `ClubAccount.dailyLossLimit` | `assertDailyLoss` in `playClubRound` |
| Session length | `ClubAccount.sessionLimitMin` | shown to the player; enforced client-side and logged |
| Self-exclusion | `ClubAccount.selfExcludedUntil` | `assertNotSelfExcluded` on play, deposit and withdraw |

Self-exclusion is set for 1–365 days and cannot be lifted early from the UI. The account page warns
before applying it.

---

## 5. Fairness and audit

* Every round has a unique id and a pre-committed `serverSeedHash`.
* The RNG is HMAC-SHA256 based and verified by Monte-Carlo tests for every game.
* `ClubAuditLog` is append-only. The admin API exposes a read path only.
* Admin mutations record actor, action, target and a small metadata object — never a password.
* `ClubGameSetting.enabled = false` is the kill switch, usable per game without a deploy.

---

## 6. Anti-fraud

* Rate limits on login, deposit, withdrawal and play.
* Idempotency keys on every money movement, so retries cannot double-credit or double-settle.
* Conditional balance updates (`WHERE balance >= amount`) make a negative balance impossible.
* Agent commission is paid from house margin, never from a player's wallet, so an agent cannot
  profit by inflating a player's balance.
* An agent payout request **holds** the amount from `ClubAgent.balance` immediately with a
  conditional `updateMany ... WHERE balance >= amount`, and carries a unique idempotency key, so a
  retried request cannot hold the same commission twice. Rejection returns the held amount.
* Tournament progress is written inside the settlement transaction and only for players who joined.
  An entry whose net win exceeds three times its turnover is flagged for human review instead of
  being auto-paid, and paid tournaments are disabled in code (`PAID_TOURNAMENTS_APPROVED = false`).
* Abnormal patterns (many accounts per IP, deposit-then-immediate-withdraw, identical device
  fingerprints) are surfaced in the staff console for review. Automated blocking is deliberately
  not enabled yet: a false positive that freezes a paying player is worse than a manual review.

---

## 7. Advertising and claims

The Club never claims or implies guaranteed profit. The following are prohibited in all copy:

* "guaranteed win", "sure profit", "risk-free", "hot", "due for a win";
* fake jackpot counters or invented winner tickers;
* demo results presented as real results;
* provider names or logos before a contract grants the right.

The registration form requires an explicit 18+ acknowledgement and a no-guaranteed-profit
acknowledgement before an account is created.

---

## 8. Go-live checklist

Everything below is already implemented and enforced in code; the unchecked items are environment
settings the owner flips at launch time, not outstanding work on the platform.

- [x] Geo-routing enforced server-side (`CLUB_BLOCKED_COUNTRIES`, conservative default list).
- [x] 18+ gate and date-of-birth check on registration.
- [x] KYC upload, magic-byte validation, and staff-only approval flow.
- [x] Provably-fair RNG with published verification (`docs/CLUB_GAMES.md`).
- [x] Responsible-play controls: limits, cool-off, self-exclusion.
- [x] Every balance mutation is idempotent and audit-logged.
- [x] Rollback plan: flip the flag off, all withdrawals stop, all balances remain intact.
- [ ] Set `CLUB_REAL_MONEY_ENABLED=true` in the production environment.
- [ ] Set `CLUB_LIVE_APPROVED=true` in the production environment.
- [ ] Point the payment adapter at the live provider credentials.
- [ ] Publish the complaints and dispute contact with a response SLA.
