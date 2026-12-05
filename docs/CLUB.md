# FORTRESS CLUB — Architecture

FORTRESS CLUB is a casino product that runs **inside the same Next.js application** but is
**completely isolated** from the platform's money systems. It has its own URL space, its own
identity, its own wallet, its own ledger, its own agents and its own admin console.

The single rule that shapes every file in this module:

> The Club can never read or write `User.pointsBalance`, `User.casinoBalance`, `PointsLedger`,
> `CasinoLedger`, `EarningsLedger`, `WalletAccount` or `WalletEntry`.

That rule is enforced by `tests/club-isolation.test.ts`, which fails the build if any Club
library references a platform money symbol.

---

## 1. URL space

| Path | Purpose |
| --- | --- |
| `/club` | Game hub: featured, categories, search, favourites, recently played |
| `/club/play/[slug]` | Standalone play page (one game, rules, odds, history) |
| `/club/wallet` | Club wallet and full ledger |
| `/club/deposit` | Deposit request + request history |
| `/club/withdraw` | Withdrawal request + request history |
| `/club/account` | Responsible-play limits, KYC request, self-exclusion |
| `/club/login` | Player sign-in |
| `/club/register` | Player registration (optional agent code) |
| `/club/agent/login` | **Agent** sign-in (separate identity) |
| `/club/agent` | Agent console |
| `/admin/club` | Staff console: deposits, withdrawals, agents, games, audit |

`src/components/Shell.tsx` returns the bare children for any path matching `^/club(/|$)`, so the
platform header, navigation and footer never leak into the Club. The Club renders its own header
from `src/components/club/ClubShell.tsx`.

The layout sets `robots: { index: false, follow: false }` so the Club stays a members-only surface
and never appears in search results.

---

## 2. Three identity layers

| Layer | Cookie | JWT issuer | Session table | Who |
| --- | --- | --- | --- | --- |
| Platform | `fortress_session` | `fortress` | `LoginSession` | Site users (points, videos, wallet) |
| Club player | `fortress_club_session` (path `/club`) | `fortress-club` | `ClubSession` | Casino players |
| Club agent | `fortress_club_agent_session` (path `/club`) | `fortress-club-agent` | `ClubAgentSession` | Agents |

A platform session cannot open `/club`, and a Club session cannot call platform APIs. The agent
cookie is signed with a *different* secret derived as `CLUB_AUTH_SECRET || AUTH_SECRET` plus the
literal suffix `:fortress-club-agent`, so a token minted for a player can never be replayed as an
agent token even if both secrets share a base.

Passwords use bcrypt cost 12. Session tokens are stored as SHA-256 hashes; the raw token exists
only in the cookie. Revocation writes `revokedAt` and every read checks it.

---

## 3. Data model

All Club tables use the `Club` prefix (17 models):

```
ClubAccount ──< ClubSession
     │      ──< ClubTransaction
     │      ──< ClubDepositRequest
     │      ──< ClubWithdrawalRequest
     │      ──< ClubGameRound
     │      ──1 ClubWallet
     │      ──1 ClubSeed
     │      ──< ClubAgentCommission
     │      ──< ClubKycDocument
     │      ──< ClubTournamentEntry
     └──> ClubAgent ──< ClubAgentSession
                └──< ClubAgentPayoutRequest
ClubTournament         (free daily/weekly leaderboards)
ClubGameSetting        (per-slug admin overrides)
ClubAuditLog           (append-only)
```

Money is stored as **integer minor units** (cents). No float ever touches a balance. The currency
is a label on `ClubWallet.currency`; the ledger stores integers only.

---

## 4. Money flow

### Deposit

```
player POST /api/club/deposit
  → rate limit (10/hour/account)
  → assertCanDeposit (status, self-exclusion, daily cap, country)
  → ClubDepositRequest { status: PENDING, agentId: account.agentId }
  → audit CLUB_DEPOSIT_REQUESTED
        │
staff POST /api/admin/club/deposits { action: APPROVE }
  → requireStaff + permission payouts.review
  → one transaction:
       creditClubWallet(tx, accountId, amount, {
         type: 'DEPOSIT',
         refType: 'club_deposit',
         refId: request.id,
         idempotencyKey: `deposit:${request.id}`
       })
       ClubDepositRequest.status = APPROVED, creditedTxId = ledger.id
       accrueCommission(tx, …)   // paid from house margin, not the player
  → audit CLUB_DEPOSIT_APPROVED
```

Nothing is credited automatically. The unique `idempotencyKey` means a double-click, a retried
webhook or a race between two staff members can only ever credit once: the second insert throws
`P2002`, which `creditClubWallet` catches and resolves to the existing row.

### Withdrawal

```
player POST /api/club/withdraw { amount, method, destination, requestId }
  → rate limit (6/hour)
  → assertCanWithdraw (ACTIVE, not self-excluded, KYC = VERIFIED, live mode)
  → if requestId already exists → return the existing request (replay)
  → one transaction:
       lockClubFunds(tx, accountId, amount, …)
         balance -= amount   (conditional updateMany WHERE balance >= amount)
         locked  += amount
         ClubTransaction { type: WITHDRAWAL, status: PENDING }
       ClubWithdrawalRequest { txId: ledger.id, idempotencyKey: requestId }
```

Approval releases the hold; rejection returns the funds and writes a `REVERSAL` row. Both happen
in a single transaction with `settleWithdrawalApproved` / `settleWithdrawalRejected`.

The browser keeps the withdrawal `requestId` in `sessionStorage` (`club_pending_withdraw`) so a
retry after a dropped connection re-uses the same key and the server cannot hold the same funds
twice.

### Betting

`playClubRound` debits the stake and credits the payout in one transaction. `bet:${requestId}` and
`win:${requestId}` are unique idempotency keys, and the UI stores `club_pending_${slug}` in
`sessionStorage` so a retry cannot settle a round twice.

---

## 5. Game engine

`src/lib/club/games.ts` is **pure**: no database, no clock, no randomness of its own. It receives
an array of floats and returns `{ payout, multiplier, outcome }`.

The floats come from:

```
HMAC-SHA256(serverSeed, `${clientSeed}:${nonce}:${cursor}`)
  → 8 × uint32 per digest → / 2^32 → [0, 1)
```

`serverSeedHash` is stored on the round **before** the outcome is produced, which is the
pre-commitment that makes the game verifiable. When the player rotates their seed the old server
seed is revealed so they can recompute every past round.

The UI never decides an outcome. It only renders what the API returns.

---

## 6. Sandbox vs live

`clubLiveMode()` is true only when **both** are set:

```
CLUB_REAL_MONEY_ENABLED=true
CLUB_LIVE_APPROVED=true
```

In sandbox:

* deposits are created as test credit requests;
* withdrawals throw `LIVE_MODE_REQUIRED`;
* the Club header shows a permanent banner: *"Sandbox mode: every deposit is test credit and
  cannot be withdrawn."*

This is deliberate. Real money is a two-key switch: the owner sets `CLUB_REAL_MONEY_ENABLED` and
`CLUB_LIVE_APPROVED` in the environment, and the code makes it impossible to switch on by accident.

---

## 7. Operational notes

* `prisma` CLI must be run from the repo root with an explicit `DATABASE_URL`:
  `DATABASE_URL="postgresql://u:p@localhost:5432/db" ./node_modules/.bin/prisma generate`
* Every admin mutation writes to `ClubAuditLog`. The audit API is read-only; there is no write
  path from the UI.
* `ClubGameSetting.enabled = false` is the kill switch: the hub marks the game as disabled and the
  play page refuses new rounds.
* Provider adapters (when contracts exist) live behind the same `playClubRound` interface so the
  UI never learns whether a round was produced by an original engine or a provider.
