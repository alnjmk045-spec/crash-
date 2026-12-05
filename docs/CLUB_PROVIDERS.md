# FORTRESS CLUB — Provider Evaluation (Option 1)

This document is a **decision record**, not an integration. No provider is integrated, no provider
name is shown to players, and no provider API is called. The purpose is to let the owner compare
the real options before signing anything.

> **Status: no contracts signed. Nothing below is a commitment or a quote.** Contract terms,
> minimums and revenue shares change constantly and must be confirmed directly with each provider.
> Figures are the publicly known ranges as of the last review and are marked as such.

---

## 1. Why a unified layer first

Whether the Club stays on originals or adds providers, the UI must never know which engine produced
a round. The integration contract is therefore fixed in advance:

```
playClubRound({ account, game, stake, params, requestId, demo })
  → adapter (original | provider A | provider B)
  → { payout, multiplier, outcome, roundId }
```

Each adapter:

* is isolated in its own module and cannot import another adapter;
* writes `ProviderLog` rows for every connect / error / timeout;
* declares which games it can serve and in which regions;
* refuses to serve a game whose `ClubGameSetting.enabled` is false;
* surfaces provider errors as a *failed round*, never as a fake win or a silent re-roll.

That way, adding a provider is a new adapter plus a contract — not a rewrite.

---

## 2. Comparison

| Provider | Strength | Typical content | Demo / test | Integration | Contract reality |
| --- | --- | --- | --- | --- | --- |
| **Evolution** | Live dealer is the category leader | Live roulette, blackjack, baccarat, game shows | Demo tables, staging environment | Seamless Wallet API, WebSocket, signed callbacks | Direct contracts are hard for small operators; usually via an aggregator. Minimums and monthly fees are common. |
| **Playtech** | Broad live + slots + bingo | Live casino, large slot library | Demo mode, certification pack | IMS / Seamless API | Enterprise-oriented; long onboarding, certification evidence required. |
| **Pragmatic Play** | Slots + live + bingo, very wide | 300+ slots, live casino, virtual sports | Demo URLs per game | Seamless API, single wallet | Popular with mid-size operators; aggregator-friendly. |
| **Games Global** | Huge slot portfolio (ex-Microgaming) | 1,000+ slots, progressive jackpots | Demo mode | QuickSpin / unified wallet | Portfolio access usually through an aggregator. |
| **Hacksaw Gaming** | High-volatility, distinctive slots | Crash-style, slots, instant wins | Demo mode | Seamless API | Smaller catalogue, strong brand fit for a modern hub. |
| **BGaming** | Provably-fair originals, flexible | Slots, crash, dice, plinko | Demo mode, provably-fair docs | Seamless API | Often the easiest first contract for a new brand. |

### Aggregators

Most small and mid-size operators reach all six through an **aggregator** rather than six direct
contracts. An aggregator gives one API, one settlement currency and one reconciliation report, at
the cost of an extra revenue share and less control over roadmap.

---

## 3. Contract checklist

Before any provider is enabled, the following must exist in writing:

- [ ] Signed agreement naming the contracting entity and the markets covered.
- [ ] Confirmed game list with per-game RTP and volatility published.
- [ ] Confirmed minimum monthly fee / revenue share / setup fee.
- [ ] Confirmed demo environment and demo credentials.
- [ ] Confirmed seamless-wallet API documentation and callback signature scheme.
- [ ] Confirmed webhook retry policy and idempotency semantics.
- [ ] Confirmed settlement currency and rounding rules (minor units).
- [ ] Confirmed data-processing agreement and player-data residency.
- [ ] Confirmed incident escalation contact and SLA.
- [ ] Confirmed permission to display the provider's name and logo.
- [ ] Confirmed that demo play is clearly labelled and never mixed with real play.

Only when **all** boxes are ticked does an adapter get written.

---

## 4. What must never happen

* A provider name or logo shown before a contract grants that right.
* Demo games presented as real-money games.
* A provider error silently converted into a win, a re-roll or a "try again" that changes the
  outcome.
* Provider content copied, scraped or proxied without authorisation.
* A second copy of the existing platform casino. The Club is a new, isolated product; it does not
  duplicate or replace `/casino`.

---

## 5. Recommendation

1. Ship the **originals** first. They are already built, tested, provably fair and fully owned.
2. Add **one** provider through an aggregator as a pilot (BGaming or Pragmatic Play are the usual
   first contracts), behind the same `playClubRound` interface.
3. Measure: session length, return-to-player, support tickets, dispute rate.
4. Only then consider a second provider, and only after the first is operationally boring.

This keeps the risk small, the audit trail clean, and the player experience consistent.
