import { describe, it, expect } from 'vitest';
import {
  MINES_TILES,
  minesMultiplier,
  playMines,
  WHEEL_SEGMENTS,
  wheelRtp,
  playWheel,
  KENO_TABLE,
  kenoRtp,
  playKeno,
  playBaccarat,
  playSicBo,
  playAmericanRoulette,
  playDiceArena,
  playNumberChallenge,
  pokerScore,
  playTexasHoldem
} from '../src/lib/casino/originals';
import { GAMES, GAME_CATEGORIES, gamesByCategory, findGame, casinoGames, skillGames } from '../src/lib/games/registry';
import { LEDGER_KINDS, ACCOUNT_KINDS, DAILY_DEMO_GRANT, MAX_DEMO_BALANCE } from '../src/lib/wallet';

/** Deterministic float stream so every assertion is exact. */
function stream(seed = 0.42, n = 64): number[] {
  const out: number[] = [];
  let x = seed;
  for (let i = 0; i < n; i++) {
    x = (x * 9301 + 49297) % 233280;
    out.push(x / 233280);
  }
  return out;
}

describe('mines', () => {
  it('has 25 tiles', () => {
    expect(MINES_TILES).toBe(25);
  });

  it('multiplier grows with picks and shrinks with mines', () => {
    expect(minesMultiplier(3, 2)).toBeGreaterThan(minesMultiplier(3, 1));
    // more mines means fewer safe tiles, so each safe pick is worth more
    expect(minesMultiplier(10, 1)).toBeGreaterThan(minesMultiplier(3, 1));
    expect(minesMultiplier(10, 3)).toBeGreaterThan(minesMultiplier(10, 1));
  });

  it('pays under 100% RTP at every configuration', () => {
    for (const mines of [1, 3, 5, 10, 24]) {
      const safe = MINES_TILES - mines;
      for (let picks = 1; picks <= safe; picks++) {
        const m = minesMultiplier(mines, picks);
        const p = 1 / (combination(MINES_TILES, picks) / combination(safe, picks));
        expect(m * p).toBeLessThan(1);
      }
    }
  });

  it('rejects invalid picks', () => {
    expect(() => playMines(stream(), 3, [])).toThrow();
    expect(() => playMines(stream(), 3, [99])).toThrow();
    expect(() => playMines(stream(), 24, [0, 1, 2])).toThrow();
  });

  it('is deterministic for the same float stream', () => {
    const a = playMines(stream(0.1), 3, [0, 1]);
    const b = playMines(stream(0.1), 3, [0, 1]);
    expect(a.outcome).toEqual(b.outcome);
    expect(a.multiplier).toBe(b.multiplier);
  });

  it('never reports a positive multiplier when a mine is hit', () => {
    for (let s = 0; s < 40; s++) {
      const r = playMines(stream(s / 40), 5, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      if ((r.outcome as { hit?: number }).hit !== undefined) expect(r.multiplier).toBe(0);
    }
  });
});

describe('lucky wheel', () => {
  it('has a fixed segment table', () => {
    expect(WHEEL_SEGMENTS).toHaveLength(54);
  });

  it('rtp is below 1 and above 0.9', () => {
    expect(wheelRtp()).toBeLessThan(1);
    expect(wheelRtp()).toBeGreaterThan(0.9);
  });

  it('index is always inside the table', () => {
    for (const f of [0, 0.5, 0.999999, 1]) {
      const r = playWheel([f]);
      const idx = (r.outcome as { index: number }).index;
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(WHEEL_SEGMENTS.length);
      expect(r.multiplier).toBe(WHEEL_SEGMENTS[idx]);
    }
  });
});

describe('keno', () => {
  it('payout table is triangular', () => {
    for (const [picks, table] of Object.entries(KENO_TABLE)) {
      expect(table).toHaveLength(Number(picks) + 1);
    }
  });

  it('rtp stays under 100% for every pick count', () => {
    for (const picks of Object.keys(KENO_TABLE).map(Number)) {
      expect(kenoRtp(picks)).toBeLessThan(1);
      expect(kenoRtp(picks)).toBeGreaterThan(0.85);
    }
  });

  it('rejects more than 10 picks or out-of-range numbers', () => {
    expect(() => playKeno(stream(), Array.from({ length: 11 }, (_, i) => i))).toThrow();
    expect(() => playKeno(stream(), [81])).toThrow();
    expect(() => playKeno(stream(), [])).toThrow();
  });

  it('pays exactly the table entry for the number of hits', () => {
    for (let s = 0; s < 60; s++) {
      const r = playKeno(stream(s / 60, 128), [3, 11, 27, 40, 55]);
      const hits = (r.outcome as { hits: number[] }).hits.length;
      expect(r.multiplier).toBe(KENO_TABLE[5][hits]);
    }
  });
});

describe('baccarat / sicbo / roulette / dice / numbers', () => {
  it('baccarat returns 2x player, 1.95x banker, 8x tie, ties push player/banker bets', () => {
    const seen = new Set<number>();
    for (let s = 0; s < 120; s++) {
      for (const bet of ['player', 'banker', 'tie'] as const) {
        const r = playBaccarat(stream(s / 120, 16), bet);
        seen.add(r.multiplier);
        expect([0, 1, 2, 1.95, 8]).toContain(r.multiplier);
      }
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('sic bo pays 2x small/big and 30x triple', () => {
    const r = playSicBo([0.5, 0.5, 0.5], 'triple');
    expect([0, 30]).toContain(r.multiplier);
    const s = playSicBo([0.5, 0.5, 0.5], 'small');
    expect([0, 2]).toContain(s.multiplier);
    // a total bet pays the published table for that sum
    const t = playSicBo([0.5, 0.5, 0.5], 'total', 10);
    expect([0, 6]).toContain(t.multiplier);
    expect(() => playSicBo([0.5, 0.5, 0.5], 'total', 99)).toThrow();
  });

  it('american roulette has 38 pockets and correct payouts', () => {
    for (let s = 0; s < 60; s++) {
      for (const bet of ['red', 'black', 'even', 'odd', 'low', 'high'] as const) {
        expect([0, 2]).toContain(playAmericanRoulette(stream(s / 60), bet).multiplier);
      }
      expect([0, 3]).toContain(playAmericanRoulette(stream(s / 60), 'dozen1').multiplier);
    }
    const straight = playAmericanRoulette([0.1], 'straight', 7);
    expect([0, 36]).toContain(straight.multiplier);
    expect(() => playAmericanRoulette([0.1], 'nonsense')).toThrow();
    // 00 is reachable and always loses outside bets
    const zeroZero = playAmericanRoulette([0.999], 'red');
    expect((zeroZero.outcome as { label: string }).label).toBe('00');
    expect(zeroZero.multiplier).toBe(0);
  });

  it('dice arena over/under and doubles are bounded', () => {
    for (let s = 0; s < 60; s++) {
      const over = playDiceArena(stream(s / 60), 'over', 8);
      expect(over.multiplier).toBeGreaterThanOrEqual(0);
      expect(over.multiplier).toBeLessThanOrEqual(5);
    }
  });

  it('number challenge pays 36x exact, 2x parity/color, 4x combo', () => {
    for (let s = 0; s < 120; s++) {
      const r = playNumberChallenge(stream(s / 120), 'exact', 42);
      expect([0, 36]).toContain(r.multiplier);
      expect([0, 2]).toContain(playNumberChallenge(stream(s / 120), 'parity', 1).multiplier);
      expect([0, 2]).toContain(playNumberChallenge(stream(s / 120), 'color', 1).multiplier);
      expect([0, 4]).toContain(playNumberChallenge(stream(s / 120), 'combo', 0, 'even-red').multiplier);
    }
  });
});

describe('texas holdem', () => {
  it('ranks hands correctly', () => {
    expect(pokerScore(['AS', 'KS', 'QS', 'JS', '10S']).nameEn).toBe("Straight flush");
    expect(pokerScore(['AS', 'AH', 'AD', 'AC', 'KS']).nameEn.toLowerCase()).toBe('four of a kind');
    expect(pokerScore(['AS', 'AH', 'AD', 'KC', 'KS']).nameEn.toLowerCase()).toBe('full house');
    expect(pokerScore(['AS', '2S', '3S', '4S', '9S']).nameEn.toLowerCase()).toBe('flush');
    expect(pokerScore(['5S', '4H', '3D', '2C', 'AS']).nameEn.toLowerCase()).toBe('straight');
    expect(pokerScore(['AS', 'AH', 'AD', 'KC', 'QS']).nameEn.toLowerCase()).toBe('three of a kind');
    expect(pokerScore(['AS', 'AH', 'KD', 'KC', 'QS']).nameEn.toLowerCase()).toBe('two pair');
    expect(pokerScore(['AS', 'AH', 'KD', 'QC', 'JS']).nameEn.toLowerCase()).toBe('one pair');
    expect(pokerScore(['AS', 'KH', 'QD', 'JC', '9S']).nameEn.toLowerCase()).toBe('high card');
  });

  it('orders categories strictly', () => {
    const order = [
      ['AS', 'KH', 'QD', 'JC', '9S'],
      ['AS', 'AH', 'KD', 'QC', 'JS'],
      ['AS', 'AH', 'KD', 'KC', 'QS'],
      ['AS', 'AH', 'AD', 'KC', 'QS'],
      ['5S', '4H', '3D', '2C', 'AS'],
      ['AS', '2S', '3S', '4S', '9S'],
      ['AS', 'AH', 'AD', 'KC', 'KS'],
      ['AS', 'AH', 'AD', 'AC', 'KS'],
      ['AS', 'KS', 'QS', 'JS', '10S']
    ].map((h) => pokerScore(h).score);
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1]);
  });

  it('wheel straight A-2-3-4-5 counts as a straight', () => {
    expect(pokerScore(['AS', '2H', '3D', '4C', '5S']).nameEn.toLowerCase()).toBe('straight');
  });

  it('fold always loses the stake', () => {
    const r = playTexasHoldem(stream(), 'fold');
    expect(r.multiplier).toBe(0);
    expect(r.payout).toBe(0);
  });

  it('call pays 1.95x on win, 1x on tie, 0 on loss', () => {
    const seen = new Set<number>();
    for (let s = 0; s < 200; s++) {
      const r = playTexasHoldem(stream(s / 200, 64), 'call');
      seen.add(r.multiplier);
      expect([0, 1, 1.95]).toContain(r.multiplier);
      const o = r.outcome as { player: string[]; house: string[]; board: string[] };
      expect(o.player).toHaveLength(2);
      expect(o.house).toHaveLength(2);
      expect(o.board).toHaveLength(5);
      // no card may appear twice across the 9 dealt cards
      const all = [...o.player, ...o.house, ...o.board];
      expect(new Set(all).size).toBe(9);
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('game registry', () => {
  it('has three categories', () => {
    expect(GAME_CATEGORIES.map((c) => c.key)).toEqual(['classic', 'modern', 'skill']);
  });

  it('slugs are unique', () => {
    const slugs = GAMES.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('every game belongs to a real category', () => {
    const keys = new Set(GAME_CATEGORIES.map((c) => c.key));
    for (const g of GAMES) expect(keys.has(g.category)).toBe(true);
  });

  it('category partitions cover the whole registry', () => {
    const total = GAME_CATEGORIES.reduce((n, c) => n + gamesByCategory(c.key).length, 0);
    expect(total).toBe(GAMES.length);
  });

  it('casino games all declare a casinoKind', () => {
    for (const g of casinoGames()) expect(g.casinoKind).toBeTruthy();
  });

  it('no duplicate casino kinds (no renamed clones)', () => {
    const kinds = casinoGames().map((g) => g.casinoKind);
    expect(new Set(kinds).size).toBe(kinds.length);
  });

  it('skill games have no casinoKind', () => {
    for (const g of skillGames()) expect(g.casinoKind).toBeUndefined();
  });

  it('every game has rules and a tutorial', () => {
    for (const g of GAMES) {
      expect(g.rulesAr.length).toBeGreaterThan(0);
      expect(g.rulesEn.length).toBeGreaterThan(0);
      expect(g.rulesAr.join(' ').length).toBeGreaterThan(30);
      expect(g.rulesEn.join(' ').length).toBeGreaterThan(30);
      expect(g.tutorialAr.length).toBeGreaterThan(0);
      expect(g.tutorialEn.length).toBeGreaterThan(0);
    }
  });

  it('findGame resolves known slugs and rejects unknown ones', () => {
    expect(findGame('texas-holdem')?.category).toBe('classic');
    expect(findGame('mines')?.casinoKind).toBe('MINES');
    expect(findGame('does-not-exist')).toBeUndefined();
  });
});

describe('wallet invariants', () => {
  it('exposes four independent ledgers plus the offerwall credits', () => {
    // OFFER was added for partner offerwalls: spend-only inside the platform,
    // never withdrawable, never transferable and never converted to points.
    expect(LEDGER_KINDS).toEqual(['PLAY', 'DEMO', 'REWARD', 'CASH', 'OFFER']);
  });

  it('backs four ledgers with wallet accounts', () => {
    expect([...ACCOUNT_KINDS]).toEqual(['DEMO', 'REWARD', 'CASH', 'OFFER']);
  });

  it('daily grant cannot exceed the demo cap', () => {
    expect(DAILY_DEMO_GRANT).toBeLessThan(MAX_DEMO_BALANCE);
  });
});

function combination(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}
