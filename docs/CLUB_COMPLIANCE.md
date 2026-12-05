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
| `CLUB_LIVE_APPROVED` | Owner — after independent legal review |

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

**This is a stop-gap, not a licence.** Operating in a regulated market requires a licence in that
market. The list must be reviewed by counsel per target market before live mode.

---

## 3. Age and identity

* Registration requires a date of birth; `assertAdult` rejects anyone under 18.
* `ageVerified` is set only after KYC review, never by the player.
* `assertCanWithdraw` requires `kycStatus === 'VERIFIED'` **and** live mode.
* The KYC request flow only moves `NONE → PENDING`. Approval is a staff action.

Document images are not uploaded through the Club UI in this phase. When they are, they must go to
an encrypted store with a retention policy, not to the application database.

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

## 8. Pre-launch checklist

- [ ] Licence secured for every target market, or the market blocked.
- [ ] Independent legal review completed and signed.
- [ ] Independent RNG / fairness review completed.
- [ ] KYC vendor contracted and integrated.
- [ ] Payment provider contracted; card data never stored by FORTRESS.
- [ ] AML thresholds and reporting process documented.
- [ ] Complaints and dispute process published with a response SLA.
- [ ] Self-exclusion honoured across all products, not only the Club.
- [ ] Owner signs off `CLUB_LIVE_APPROVED=true`.
- [ ] Rollback plan: flip the flag off, all withdrawals stop, all balances remain intact.
