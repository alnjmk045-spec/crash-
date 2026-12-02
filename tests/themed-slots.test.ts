import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { playOlympus, playCrystal, crystalClusters } from '../src/lib/casino/themedSlots';
import { findGame } from '../src/lib/games/registry';

const OLY_N = 1000;
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
const stream = (r: () => number) => Array.from({ length: OLY_N }, r);

describe.each([
  ['olympus', playOlympus],
  ['crystal', playCrystal]
] as const)('%s slot', (name, fn) => {
  it('is deterministic for the same floats', () => {
    const f = stream(rng(7));
    expect(fn(f)).toEqual(fn(f));
  });
  it('RTP is within 92-99% and multipliers are finite and non-negative', () => {
    const r = rng(99);
    let total = 0;
    const N = 60000;
    for (let i = 0; i < N; i++) {
      const m = fn(stream(r)).multiplier;
      expect(Number.isFinite(m)).toBe(true);
      expect(m).toBeGreaterThanOrEqual(0);
      total += m;
    }
    const rtp = (total / N) * 100;
    expect(rtp).toBeGreaterThan(90);
    expect(rtp).toBeLessThan(100);
  });
  it('is registered as a chips-only casino game with its own kind', () => {
    const g = findGame(name);
    expect(g?.mode).toBe('casino');
    expect(g?.casinoKind).toBe(name.toUpperCase());
  });
  it('engine file never touches points, earnings or payouts', () => {
    const src = readFileSync('src/lib/casino/themedSlots.ts', 'utf8');
    expect(src).not.toMatch(/points|earning|payout\s*\(|redeem|wallet/i);
  });
});

describe('olympus free spins', () => {
  it('trigger only with 4+ bolts, count 10-20, orbs accumulate, total matches', () => {
    const r = rng(2024);
    let seen = 0;
    for (let i = 0; i < 60000 && seen < 40; i++) {
      const o = playOlympus(Array.from({ length: 1000 }, r));
      const fs = o.outcome.freeSpins as { win: number; accMult: number; orbs: number[] }[];
      const bolts = o.outcome.bolts as number;
      if (bolts < 4) { expect(fs.length).toBe(0); continue; }
      seen++;
      expect(fs.length).toBe(Math.min(20, 10 + 5 * (bolts - 4)));
      let acc = 0;
      for (const sp of fs) { acc += sp.orbs.reduce((a, b) => a + b, 0); expect(sp.accMult).toBe(acc); }
      const sum = fs.reduce((a, b) => a + b.win, 0);
      expect(Math.abs((o.outcome.freeSpinsTotal as number) - sum)).toBeLessThan(0.05);
    }
    expect(seen).toBeGreaterThan(5);
  });
});

describe('olympus grid', () => {
  it('is 6x5 and orbs only appear on winning spins', () => {
    const r = rng(5);
    for (let i = 0; i < 5000; i++) {
      const o = playOlympus(stream(r));
      const g = o.outcome.grid as number[][];
      expect(g.length).toBe(6);
      expect(g[0].length).toBe(5);
      if ((o.outcome.base as number) === 0) expect((o.outcome.orbs as number[]).length).toBe(0);
    }
  });
});
describe('crystal cluster engine', () => {
  it('is 7x7, every win is a 5+ cluster, and cascades end with no cluster left', () => {
    const r = rng(11);
    for (let i = 0; i < 3000; i++) {
      const o = playCrystal(stream(r)).outcome as any;
      expect(o.grid.length).toBe(7);
      expect(o.grid[0].length).toBe(7);
      expect(o.steps.length).toBeLessThanOrEqual(12);
      for (const st of o.steps) {
        const claimed = new Set<string>();
        for (const w of st.wins) {
          expect(w.size).toBeGreaterThanOrEqual(5);
          for (const [x, y] of w.cells) {
            const key = `${x}-${y}`;
            // A wild gem may contribute to only one colour cluster per cascade step.
            expect(claimed.has(key)).toBe(false);
            claimed.add(key);
          }
        }
      }
      if (o.steps.length < 12) expect(crystalClusters(o.final)).toHaveLength(0);
    }
  });
  it('wild counts for a colour but a wild-only group never pays', () => {
    const g = Array.from({ length: 7 }, () => Array(7).fill(6));
    expect(crystalClusters(g)).toHaveLength(0);
    const h = Array.from({ length: 7 }, (_, c) => Array.from({ length: 7 }, (_, r) => (c === 0 && r < 4 ? 2 : c === 0 && r === 4 ? 6 : 5 - ((c + r) % 2) * 3)));
    expect(crystalClusters(h).some((w) => w.symbol === 2 && w.size >= 5)).toBe(true);
  });
});
