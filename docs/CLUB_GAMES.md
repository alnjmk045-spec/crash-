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
