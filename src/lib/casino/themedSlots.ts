import type { RoundResult } from './originals';

/**
 * Two themed slot engines. Pure functions of the provably-fair float stream.
 *
 *  - OLYMPUS: 6x5 grid, "scatter pays" (8+ of one symbol anywhere), plus
 *    lightning orbs that multiply a winning spin.
 *  - CRYSTAL: 7x7 cluster grid. Groups of 5+ matching gems connected
 *    orthogonally pay; wild gems can join one winning colour cluster.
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

/**
 * Crystal Cascade: 7x7 cluster pays. 5+ same-colour gems touching horizontally or vertically
 * win. A wild coin counts as any colour inside a cluster. Winning gems vanish, the rest drop
 * and new gems fall in, repeating until nothing wins. Chips only.
 */
export const CRYSTAL_REELS = 7;
export const CRYSTAL_ROWS = 7;
/** 0 ruby, 1 amethyst, 2 emerald, 3 topaz, 4 diamond, 5 sapphire, 6 wild coin */
export const CRYSTAL_NAMES = ['ruby', 'amethyst', 'emerald', 'topaz', 'diamond', 'sapphire', 'coin'] as const;
export const CRYSTAL_FLOATS = 700;
export const CRY_MAX_STEPS = 12;
const CRY_WEIGHTS = [1, 1, 1, 1, 1, 1];
const CRY_WILD_CHANCE = 0.02;
/** Pay (x bet, before scale) for a cluster of 5, 6, 7, 8, 9+ gems. */
export const CRY_PAY: number[][] = [
  [0.5, 1, 2.5, 8, 14],
  [0.5, 1, 2.4, 8, 14],
  [0.5, 0.9, 2.2, 7, 12],
  [0.3, 0.9, 2, 6, 10],
  [0.3, 0.8, 1.9, 5, 10],
  [0.3, 0.8, 1.8, 5, 10]
];
export const CRY_SCALE = 0.813;
const CRY_MAX_MULT = 2000;

export type CrystalWin = { symbol: number; size: number; amount: number; cells: [number, number][] };
export type CrystalStep = { grid: number[][]; wins: CrystalWin[]; amount: number };

function cryCell(f: number): number {
  if (f < CRY_WILD_CHANCE) return 6;
  return pick((f - CRY_WILD_CHANCE) / (1 - CRY_WILD_CHANCE), CRY_WEIGHTS);
}

export function crystalClusters(grid: number[][]): CrystalWin[] {
  const out: CrystalWin[] = [];
  // A wild cell can substitute for one colour only in a single winning cluster.
  // Keep non-winning groups from claiming wilds so another colour can use them.
  const claimedWilds = new Set<number>();
  for (let s = 0; s < 6; s++) {
    const seen = new Set<number>();
    for (let c = 0; c < CRYSTAL_REELS; c++) {
      for (let r = 0; r < CRYSTAL_ROWS; r++) {
        const key = c * CRYSTAL_ROWS + r;
        if (seen.has(key) || grid[c][r] !== s) continue;
        const cells: [number, number][] = [];
        const stack: [number, number][] = [[c, r]];
        const local = new Set<number>([key]);
        while (stack.length) {
          const [x, y] = stack.pop()!;
          cells.push([x, y]);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= CRYSTAL_REELS || ny >= CRYSTAL_ROWS) continue;
            const k = nx * CRYSTAL_ROWS + ny;
            if (local.has(k) || (grid[nx][ny] === 6 && claimedWilds.has(k))) continue;
            const v = grid[nx][ny];
            if (v === s || v === 6) {
              local.add(k);
              stack.push([nx, ny]);
            }
          }
        }
        for (const [x, y] of cells) if (grid[x][y] === s) seen.add(x * CRYSTAL_ROWS + y);
        if (cells.length >= 5) {
          for (const [x, y] of cells) {
            if (grid[x][y] === 6) claimedWilds.add(x * CRYSTAL_ROWS + y);
          }
          const bucket = Math.min(4, cells.length - 5);
          out.push({ symbol: s, size: cells.length, amount: Number((CRY_PAY[s][bucket] * CRY_SCALE).toFixed(4)), cells });
        }
      }
    }
  }
  return out;
}

export function playCrystal(f: number[]): RoundResult {
  let k = 0;
  const next = () => f[k++] ?? 0.5;
  let grid: number[][] = Array.from({ length: CRYSTAL_REELS }, () => Array.from({ length: CRYSTAL_ROWS }, () => cryCell(next())));
  const first = grid.map((c) => c.slice());
  const steps: CrystalStep[] = [];
  let total = 0;
  while (steps.length < CRY_MAX_STEPS && total < CRY_MAX_MULT) {
    const wins = crystalClusters(grid);
    if (!wins.length) break;
    const amount = wins.reduce((a, w) => a + w.amount, 0);
    total += amount;
    steps.push({ grid: grid.map((c) => c.slice()), wins, amount: Number(amount.toFixed(4)) });
    const gone = new Set<number>();
    for (const w of wins) for (const [x, y] of w.cells) gone.add(x * CRYSTAL_ROWS + y);
    grid = grid.map((col, c) => {
      const keep = col.filter((_, r) => !gone.has(c * CRYSTAL_ROWS + r));
      const fill = Array.from({ length: CRYSTAL_ROWS - keep.length }, () => cryCell(next()));
      return [...fill, ...keep];
    });
  }
  const multiplier = Number(Math.min(total, CRY_MAX_MULT).toFixed(3));
  const drops = steps.length;
  const detailAr = multiplier === 0 ? 'لا يوجد فوز' : `${drops} ضربة — ${multiplier}×`;
  const detailEn = multiplier === 0 ? 'No win' : `${drops} drop${drops > 1 ? 's' : ''} — ${multiplier}x`;
  return {
    outcome: { game: 'crystal', grid: first, steps, final: grid, wins: steps.flatMap((s) => s.wins.map((w) => ({ symbol: w.symbol, size: w.size, amount: w.amount }))), drops, burst: 1, base: multiplier },
    multiplier,
    payout: 0,
    detailAr,
    detailEn
  };
}
