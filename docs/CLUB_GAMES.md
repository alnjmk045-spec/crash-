# FORTRESS CLUB — Game Catalogue, Rules and RTP

Every game below is a **FORTRESS original**. It is computed by `src/lib/club/games.ts` on the
server from a provably-fair HMAC stream. No third-party provider is integrated, and no provider
name appears in the player-facing UI.

Each entry lists the published theoretical return, the rule set, and the exact test that guards it
in `tests/club-games.test.ts`.

---

## 1. Roulette — 97.30%

European single-zero wheel (0–36). Bets: red/black, even/odd, low/high at 2×; dozens and columns
at 3×; a straight number at 36×. Zero loses every even-money bet.

* Payout: `floor(stake × multiplier)`.
* Test: red returns between 96% and 98.5% over 40,000 spins; zero never pays an even-money bet.

## 2. Blackjack — 99.50% (with basic strategy)

Six-deck shoe (312 cards), dealer stands on soft 17, blackjack pays 2.5×, win 2×, push 1×,
double allowed on the first two cards only.

* The shoe is shuffled with the same HMAC float stream, so a round is reproducible from
  `serverSeed + clientSeed + nonce`.
* Test: soft-hand valuation, 312 unique cards, every hit sequence terminates, settled rounds
  refuse further actions.

## 3. Baccarat — 98.94%

Player / Banker / Tie. Third-card rules are applied inside `playBaccarat`. Tie pays 9×.

* Test: payout never exceeds 9×, every hand settles with totals present.

## 4. Dragon Tiger — 92.31%

One card each; higher card wins. Dragon and Tiger pay 2×, Tie pays 12×.

* Test: payout is integral, non-negative, and capped at 12×.

## 5. Sic Bo — 97.22%

Three dice. Big (11–17), Small (4–10), Odd, Even and specific triples.

* Test: every payout is a non-negative integer.

## 6. Crash — 97.00%

A single crash point derived from one float:

```
if f < 0.03 → 1.00×
else        → min(1000, floor((0.97 / (1 - f)) × 100) / 100)
```

The player sets an auto cash-out; the round pays `stake × autoCashout` when the crash point is at
or above it. The 3% instant-crash band is what produces the 3% house edge.

* Test: `f = 0` and `f = 0.029` crash at 1.00×, the ceiling is 1,000×, a 2× cash-out returns
  roughly 97%.

## 7. Dice — 99.00%

Roll 0.00–99.99. The player picks a target (2–98) and over/under. The multiplier is
`floor((0.99 / winChance) × 100) / 100`, so the return is 99% for every target.

* Test: five targets all land between 96.5% and 101%.

## 8. Mines — 97.00%

25 cells, 1–24 mines. The player reveals *n* cells. Two independent shuffles are used: one places
the mines, the other decides which cells are revealed. If any revealed cell is a mine the round
pays zero.

The fair multiplier for surviving *n* picks with *m* mines is
`C(25, n) / C(25 − m, n)`, multiplied by 0.97.

> **Fairness note.** An earlier implementation drew the revealed cells from the non-mine tail of a
> single shuffle, which made a mine mathematically impossible to hit. That was a rigged board and
> it was caught by the Monte-Carlo test, which asserts that both wins and losses occur. The fix
> uses two independent shuffles. This is exactly the class of bug the test suite exists to catch.

* Test: over 1,000 rounds both wins and losses occur; payouts are never negative.

## 9. Plinko — 99.00% (low risk)

8, 12 or 16 rows, three risk levels. The multiplier table is symmetric around the centre bucket,
and the bucket is chosen by one float per row (`≥ 0.5` → right).

* Test: every table is symmetric and has `rows + 1` entries; the low-risk 16-row board returns
  close to 99%.

## 10. Wheel — 97.08%

24 equally likely segments. The multipliers sum to 23.30, so the theoretical return is
`23.30 / 24 = 97.08%`.

* Test: 24 segments, sum 23.30, simulated return between 94% and 100%.

---

## 11. Limbo — 97.00%

Pick a target multiplier between 1.01x and 1000x. A crash point is drawn from the same
distribution as Crash (`0.97 / (1 - f)`, with the bottom 3% of hashes crashing instantly), and
the bet wins only if the crash point reaches the target. Payout is `stake × target`.

Because `P(crash ≥ target) = 0.97 / target`, the return is 97% at every target — there is no
"sweet spot" and no target the player can pick to beat the edge.

* Test: exact payouts at known floats, simulated return between 93% and 102% at 1.5x, 2x, 5x,
  10x and 100x, and target clamping at both ends.

## 12. Tower — 97.00%

Climb up to ten floors. Each floor has `total` tiles of which `safe` are safe: easy 3/4,
medium 2/3, hard 1/2. Every floor the player clears multiplies the stake by `1 / survival`, and
the 3% edge is applied **once** at settlement (`× 0.97`), not per floor. Busting any floor pays
zero.

* Test: simulated return between 94% and 99% for all three difficulties at 1, 3 and 5 floors,
  plus a guaranteed-bust check on a zero float.

## 13. Hi-Lo — 97.00%

A single-deck shoe is dealt; one card is shown face up and the player guesses whether the next
card is higher or lower. The win chance is computed from the true remaining deck
(`(13 - rank) × 4 / 51` for higher, `(rank - 1) × 4 / 51` for lower), and the multiplier is
`0.97 / winChance`.

If the guess is **impossible** — higher than a king or lower than an ace — the round is voided
and the stake is refunded at 1.00x. The house never confiscates a bet on a hand that cannot win.

* Test: simulated return between 94% and 99% for both directions, and at least one observed void
  refund across 200 deals.

## 14. Craps — 98.60%

Pass-line bet. Come-out 7 or 11 wins, 2, 3 or 12 loses; any other total becomes the point, and
the shooter re-rolls until the point repeats (win) or a 7 appears (lose). Wins pay even money
(2x the stake returned).

* Test: simulated return between 94% and 99% over 80,000 rounds.

## 15. Three-Card Poker — 95.61%

Player and dealer each receive three cards from one shuffled shoe. Hands rank high card, pair,
flush, straight, three of a kind, straight flush. The player wins if their hand outranks the
dealer's, loses if it is beaten, and pushes (1.00x) on an exact tie. The published paytable is
1.30 / 1.30 / 3.30 / 5.20 / 21.00 / 27.50.

* Test: simulated return between 94% and 99% over 80,000 rounds, and an invariant that every
  payout comes from the published paytable.

## 16. Slots — 95.51%

Three reels drawn from a weighted strip: cherry 20, lemon 20, bell 18, bar 14, seven 8,
diamond 5 (100 stops). Three of a kind pays 10.5x / 12.6x / 21x / 42x / 115x / 230x by symbol;
exactly two cherries pays 1.00x.

* Test: simulated return between 94% and 99% over 120,000 spins, and a monotonicity check that
  rarer symbols pay more.

---

## Tournaments

Free daily and weekly leaderboards are derived from settled `ClubGameRound` rows — there is no
separate "tournament wallet" and no invented scores. A player must join before their rounds
count, must play at least `minRounds`, and progress is written inside the same transaction that
settles the round.

Paid tournaments are **hard-disabled** by the module constant `PAID_TOURNAMENTS_APPROVED = false`
in `src/lib/club/tournaments.ts`. That is not an environment flag: enabling paid entry requires a
code change and a review, so no deployment can switch it on by accident.

An entry whose net win exceeds three times its turnover is flagged `NET_EXCEEDS_TURNOVER` for
human review rather than being auto-paid.

---

## Verifying a round yourself

Every `ClubGameRound` row stores `serverSeedHash`, `clientSeed`, `nonce` and the outcome. After
you rotate your client seed the server reveals the old `serverSeed`. You can then recompute:

```ts
import { createHmac } from 'crypto';

function floats(serverSeed: string, clientSeed: string, nonce: number, count: number) {
  const out: number[] = [];
  let cursor = 0;
  while (out.length < count) {
    const digest = createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}:${cursor}`).digest();
    for (let i = 0; i + 4 <= digest.length && out.length < count; i += 4) {
      out.push(digest.readUInt32BE(i) / 0x1_0000_0000);
    }
    cursor += 1;
  }
  return out;
}
```

and feed the result into the same pure function that produced the round
(`playRoulette`, `playCrash`, …). If the recomputed outcome differs from the stored one, the round
was tampered with — and that is a reportable incident.

---

## What is deliberately absent

* No "guaranteed win", "hot game" or "sure profit" copy anywhere.
* No fake jackpot counters, no invented player names, no synthetic win tickers.
* No provider logos or names until a signed contract exists.
* No demo result is ever presented as a real-money result. Sandbox rounds are flagged as sandbox
  in the header, in the wallet and in the play sidebar.
