import type { RoundResult } from './originals';

/**
 * Two themed slot engines. Pure functions of the provably-fair float stream.
 *
 *  - OLYMPUS: 6x5 grid, "scatter pays" (8+ of one symbol anywhere), plus
 *    lightning orbs that multiply a winning spin.
 *  - CRYSTAL: 5x3 grid, 243 ways (adjacent reels from the left), prism wilds
 *    on reels 2-4 and a gem-burst bonus on big wins.
 *
 * Chips only. Pure math: no database, no imports besides a type.
 */

function pick(f: number, weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  const target = Math.min(0.999999999, Math.max(0, f)) * total;
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (target < acc) return i;
  }
  return weights.length - 1;
}

/* ------------------------------ OLYMPUS ------------------------------ */

export const OLYMPUS_COLS = 6;
export const OLYMPUS_ROWS = 5;
/** 0 crown, 1 chalice, 2 shield, 3 helm, 4 red gem, 5 blue gem, 6 green gem, 7 gold gem, 8 lightning scatter */
export const OLYMPUS_NAMES = ['crown', 'chalice', 'shield', 'helm', 'ruby', 'sapphire', 'emerald', 'topaz', 'bolt'] as const;
const OLY_WEIGHTS = [4, 6, 8, 10, 14, 15, 16, 17, 3];
/** Pay per symbol for [8-9, 10-11, 12+] of a kind, as a multiple of the bet. */
const OLY_PAY: [number, number, number][] = [
  [10, 25, 100],
  [2.5, 10, 50],
  [2, 5, 25],
  [1.5, 2, 15],
  [1, 1.5, 12],
  [0.8, 1.2, 8],
  [0.5, 1, 5],
  [0.4, 0.9, 4],
  [0, 0, 0]
];
const OLY_ORBS = [2, 3, 4, 5, 6, 8, 10, 15, 25, 50, 100];
const OLY_ORB_WEIGHTS = [30, 22, 16, 12, 8, 5, 3, 2, 1, 0.5, 0.2];
export const OLY_SCALE = 0.466;
const OLY_ORB_CHANCE = 0.09;

const OLY_FS_BASE = 10;
const OLY_FS_MAX = 20;
const OLY_FS_ORB_CHANCE = 0.22;
/** Floats consumed by one Olympus spin: 30 cells plus 6 orb rolls. */
const OLY_STRIDE = 40;
export const OLYMPUS_FLOATS = 64 + OLY_STRIDE * OLY_FS_MAX;

function olyGrid(f: number[], off: number) {
  const grid: number[][] = [];
  for (let c = 0; c < OLYMPUS_COLS; c++) {
    const col: number[] = [];
    for (let r = 0; r < OLYMPUS_ROWS; r++) col.push(pick(f[off + c * OLYMPUS_ROWS + r] ?? 0.5, OLY_WEIGHTS));
    grid.push(col);
  }
  const counts = new Array(OLY_WEIGHTS.length).fill(0);
  for (const col of grid) for (const s of col) counts[s]++;
  let base = 0;
  const wins: { symbol: number; count: number; amount: number }[] = [];
  for (let s = 0; s < 8; s++) {
    const n = counts[s];
    if (n < 8) continue;
    const tier = n >= 12 ? 2 : n >= 10 ? 1 : 0;
    const amount = OLY_PAY[s][tier] * OLY_SCALE;
    base += amount;
    wins.push({ symbol: s, count: n, amount });
  }
  return { grid, counts, base, wins };
}

function olyOrbs(f: number[], off: number, chance: number): number[] {
  const orbs: number[] = [];
  for (let i = 0; i < 3; i++) {
    if ((f[off + i * 2] ?? 1) < chance) orbs.push(OLY_ORBS[pick(f[off + i * 2 + 1] ?? 0.5, OLY_ORB_WEIGHTS)]);
  }
  return orbs;
}

/**
 * Base spin: 8+ matching symbols pay anywhere, orbs multiply a winning spin.
 * 4+ lightning bolts trigger FREE SPINS (10, +5 per extra bolt, max 20). In free
 * spins orbs stay: every orb adds to a running multiplier that applies to all wins
 * from then on. All spins come from the same committed float stream.
 */
export function playOlympus(f: number[]): RoundResult {
  const first = olyGrid(f, 0);
  const bolts = first.counts[8];
  let base = first.base;
  const orbs: number[] = [];
  let orbMult = 0;
  if (base > 0) {
    for (const v of olyOrbs(f, 30, OLY_ORB_CHANCE)) {
      orbs.push(v);
      orbMult += v;
    }
  }
  let multiplier = orbMult > 0 ? base * orbMult : base;

  const freeSpins: { grid: number[][]; wins: { symbol: number; count: number; amount: number }[]; orbs: number[]; accMult: number; win: number }[] = [];
  let fsTotal = 0;
  if (bolts >= 4) {
    const spins = Math.min(OLY_FS_MAX, OLY_FS_BASE + 5 * (bolts - 4));
    let acc = 0;
    for (let i = 0; i < spins; i++) {
      const off = 64 + i * OLY_STRIDE;
      const g = olyGrid(f, off);
      const o = olyOrbs(f, off + 30, OLY_FS_ORB_CHANCE);
      acc += o.reduce((a, b) => a + b, 0);
      const win = g.base > 0 ? g.base * Math.max(1, acc) : 0;
      fsTotal += win;
      freeSpins.push({ grid: g.grid, wins: g.wins, orbs: o, accMult: acc, win: Number(win.toFixed(3)) });
    }
    multiplier += fsTotal;
  }
  multiplier = Number(multiplier.toFixed(3));
  const detailAr = multiplier === 0 ? 'لا يوجد فوز' : freeSpins.length ? `لفات مجانية ${freeSpins.length} — ${multiplier}×` : orbs.length ? `صاعقة! ${multiplier}×` : `${multiplier}×`;
  const detailEn = multiplier === 0 ? 'No win' : freeSpins.length ? `${freeSpins.length} free spins — ${multiplier}x` : orbs.length ? `Lightning! ${multiplier}x` : `${multiplier}x`;
  return {
    outcome: { game: 'olympus', grid: first.grid, counts: first.counts, wins: first.wins, bolts, scatterPay: 0, orbs, base: Number(base.toFixed(3)), freeSpins, freeSpinsTotal: Number(fsTotal.toFixed(3)) },
    multiplier,
    payout: 0,
    detailAr,
    detailEn
  };
}

/* ------------------------------ CRYSTAL ------------------------------ */

export const CRYSTAL_REELS = 5;
export const CRYSTAL_ROWS = 3;
/** 0 diamond, 1 ruby, 2 emerald, 3 sapphire, 4 amethyst, 5 citrine, 6 prism wild (reels 2-4) */
export const CRYSTAL_NAMES = ['diamond', 'ruby', 'emerald', 'sapphire', 'amethyst', 'citrine', 'prism'] as const;
const CRY_WEIGHTS = [4, 7, 10, 13, 16, 18];
const CRY_WILD_CHANCE = 0.07;
/** Pay per way for 3, 4, 5 reels. */
const CRY_PAY: [number, number, number][] = [
  [0.8, 4, 20],
  [0.5, 2, 10],
  [0.3, 1.2, 6],
  [0.2, 0.8, 4],
  [0.15, 0.5, 2.5],
  [0.1, 0.4, 2]
];
export const CRY_SCALE = 0.182;
const BURST_THRESHOLD = 4;
const BURST_MULT = [2, 3, 5];
const BURST_WEIGHTS = [60, 30, 10];

export function playCrystal(f: number[]): RoundResult {
  const grid: number[][] = [];
  for (let c = 0; c < CRYSTAL_REELS; c++) {
    const col: number[] = [];
    for (let r = 0; r < CRYSTAL_ROWS; r++) {
      const i = c * CRYSTAL_ROWS + r;
      const wildOk = c >= 1 && c <= 3;
      if (wildOk && (f[i + 15] ?? 1) < CRY_WILD_CHANCE) col.push(6);
      else col.push(pick(f[i] ?? 0.5, CRY_WEIGHTS));
    }
    grid.push(col);
  }
  let base = 0;
  const wins: { symbol: number; reels: number; ways: number; amount: number }[] = [];
  for (let s = 0; s < 6; s++) {
    let ways = 1;
    let reels = 0;
    for (let c = 0; c < CRYSTAL_REELS; c++) {
      const n = grid[c].filter((x) => x === s || x === 6).length;
      if (n === 0) break;
      ways *= n;
      reels++;
    }
    if (reels >= 3) {
      const amount = CRY_PAY[s][reels - 3] * ways * CRY_SCALE;
      base += amount;
      wins.push({ symbol: s, reels, ways, amount: Number(amount.toFixed(3)) });
    }
  }
  let burst = 1;
  if (base >= BURST_THRESHOLD) burst = BURST_MULT[pick(f[30] ?? 0.5, BURST_WEIGHTS)];
  const multiplier = Number((base * burst).toFixed(3));
  const detailAr = multiplier === 0 ? 'لا يوجد فوز' : burst > 1 ? `انفجار الكريستال ${burst}× — ${multiplier}×` : `${multiplier}×`;
  const detailEn = multiplier === 0 ? 'No win' : burst > 1 ? `Crystal burst ${burst}x — ${multiplier}x` : `${multiplier}x`;
  return {
    outcome: { game: 'crystal', grid, wins, burst, base: Number(base.toFixed(3)) },
    multiplier,
    payout: 0,
    detailAr,
    detailEn
  };
}
