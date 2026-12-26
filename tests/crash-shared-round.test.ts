import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BETTING_MS,
  CYCLE_MS,
  MAX_ROUND_POINT,
  RUN_MS,
  ROUND_EPOCH_MS,
  roundCrashPoint,
  roundDigest,
  roundDurationMs,
  roundIdAt,
  roundStartMs,
  roundView
} from '../src/lib/casino/crash-round';

const src = (p: string) => readFileSync(join(process.cwd(), 'src', p), 'utf8');

describe('shared crash round', () => {
  it('gives two players asking at the same moment the same round', () => {
    const t = ROUND_EPOCH_MS + 10 * CYCLE_MS + 1234;
    expect(roundIdAt(t)).toBe(roundIdAt(t));
    expect(roundView(t).roundId).toBe(roundView(t).roundId);
    // One millisecond later, inside the same cycle, still the same round.
    expect(roundIdAt(t + 1)).toBe(roundIdAt(t));
  });

  it('moves to the next round exactly one cycle later', () => {
    const t = roundStartMs(42) + 5;
    expect(roundIdAt(t)).toBe(42);
    expect(roundIdAt(t + CYCLE_MS)).toBe(43);
  });

  it('counts down while bets are open, then runs, then settles', () => {
    const start = roundStartMs(7);
    const betting = roundView(start + 1000);
    expect(betting.phase).toBe('betting');
    expect(betting.startsInMs).toBe(BETTING_MS - 1000);

    const running = roundView(start + BETTING_MS + 500);
    expect(running.phase).toBe('running');
    expect(running.elapsedMs).toBe(500);

    const settling = roundView(start + BETTING_MS + RUN_MS + 100);
    expect(settling.phase).toBe('settling');
  });

  it('never shows the crash point before the round is over', () => {
    // Every betting sample, and a running sample taken before the rise ends.
    for (const id of [7, 99, 1234]) {
      const start = roundStartMs(id);
      for (const t of [start, start + 1000, start + BETTING_MS - 1]) {
        const v = roundView(t);
        expect(v.phase).toBe('betting');
        expect(v.crashPoint).toBeUndefined();
        expect(v.digest).toBeUndefined();
      }
      const mid = start + BETTING_MS + Math.max(0, Math.floor(roundDurationMs(id) / 2));
      if (roundDurationMs(id) > 1000) {
        const v = roundView(mid);
        expect(v.phase).toBe('running');
        expect(v.crashPoint).toBeUndefined();
      }
      const after = roundView(start + BETTING_MS + RUN_MS + 1);
      expect(after.crashPoint).toBeGreaterThanOrEqual(1);
      expect(after.digest).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('fixes the point per round, before any bet can land', () => {
    for (const id of [1, 2, 500, 98765]) {
      expect(roundCrashPoint(id)).toBe(roundCrashPoint(id));
      expect(roundDigest(id)).toBe(roundDigest(id));
    }
    // Different rounds do not share a point by construction of the digest.
    const points = new Set(Array.from({ length: 200 }, (_, i) => roundCrashPoint(1000 + i)));
    expect(points.size).toBeGreaterThan(20);
  });

  it('caps the point and finishes every round inside the run window', () => {
    for (let id = 1; id <= 500; id++) {
      const point = roundCrashPoint(id);
      expect(point).toBeGreaterThanOrEqual(1);
      expect(point).toBeLessThanOrEqual(MAX_ROUND_POINT);
      expect(roundDurationMs(id)).toBeLessThanOrEqual(RUN_MS);
    }
  });

  it('bets join the countdown window, not a round of their own', () => {
    const live = src('lib/casino/crash-live.ts');
    expect(live).toContain('roundView()');
    expect(live).toContain("ROUND_IN_PROGRESS");
    expect(live).toContain('roundCrashPoint(roundId)');
    expect(live).toContain('roundStartMs(roundId) + BETTING_MS');
    // The old per-bet point must be gone from the start path.
    expect(live).not.toContain('crashPointFor(seed.serverSeed, seed.clientSeed, nonce)');
  });
});

describe('roulette shows its number only after the spin', () => {
  const src2 = (p: string) => readFileSync(join(process.cwd(), 'src', p), 'utf8');

  it('the american board holds its result for the spin', () => {
    const board = src2('components/casino/OriginalsClient.tsx');
    expect(board).toContain('holdMs');
    expect(board).toContain('setRevealing(true)');
    expect(board).toContain('}, 5200)');
    // The wheel must outlast the reveal, not the other way round.
    expect(board).toContain('<AmericanWheel');
    // The shared result panel must not print the outcome mid-spin.
    expect(board).toContain('{last && !revealing ? (');
  });

  it('the european board already waits for its wheel', () => {
    const casino = src2('components/casino/CasinoClient.tsx');
    expect(casino).toContain('setSpinning(true)');
    expect(casino).toContain('setRevealed(true)');
    expect(casino).toMatch(/5600/);
  });
});

describe('mines and the wheel hold their result too', () => {
  const board = () => readFileSync(join(process.cwd(), 'src/components/casino/OriginalsClient.tsx'), 'utf8');

  it('mines turns the cells over one at a time before the result', () => {
    const src3 = board();
    expect(src3).toContain('setRevealCount');
    expect(src3).toContain('}, 120);');
    const mines = readFileSync(join(process.cwd(), 'src/components/casino/MinesBoard.tsx'), 'utf8');
    expect(mines).toContain('revealing ? order.slice(0, revealCount) : order');
    expect(mines).toContain('void play({ mines: mineCount, picks }, -1);');
    // The server's shape for this game: picks, minesAt, hit.
    expect(mines).toContain('asNumbers(source.minesAt)');
    expect(mines).toContain("typeof source.hit === 'number'");
  });

  it('the mines board owns its own state, outside the page component', () => {
    // A board declared inside the page is a new component identity on every
    // parent render, so its selection state is thrown away and the cells read
    // as dead. The board is a top-level component for that reason.
    const mines = readFileSync(join(process.cwd(), 'src/components/casino/MinesBoard.tsx'), 'utf8');
    expect(mines).toContain('export function MinesBoard');
    expect(mines).toContain('useState<number[]>([])');
    expect(board()).toContain("import { MinesBoard } from './MinesBoard';");
  });

  it('the wheel game holds its result for the spin', () => {
    expect(board()).toContain('void play({}, 2200);');
  });
});
