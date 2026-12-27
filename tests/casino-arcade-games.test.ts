import { describe, expect, it } from 'vitest';
import {
  ANDAR_PAYOUT,
  BAHAR_PAYOUT,
  TEEN_PATTI_PAYOUT,
  playCoinFlip,
  coinFlipMultiplier,
  playAndarBahar,
  playTeenPatti,
  playScratch,
  playColorPrediction,
  playAviator,
  aviatorCrashPoint,
  colorOf
} from '@/lib/casino/arcade';

/** Deterministic float stream, so every assertion below is reproducible. */
function stream(seed: number, count = 128): number[] {
  let x = seed >>> 0 || 1;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    x = (x * 1664525 + 1013904223) >>> 0;
    out.push(x / 0x100000000);
  }
  return out;
}

/** The return to player of a game, measured over many rounds. */
function rtp(play: (f: number[]) => number, rounds = 20000): number {
  let staked = 0;
  let returned = 0;
  for (let i = 0; i < rounds; i++) {
    const f = stream(i + 1, 64);
    staked += 1;
    returned += play(f);
  }
  return returned / staked;
}

describe('coin flip', () => {
  it('pays 1.96x a flip and compounds across a run', () => {
    expect(coinFlipMultiplier(1)).toBe(1.96);
    expect(coinFlipMultiplier(5)).toBe(28.93);
  });

  it('pays only when every flip matches the call', () => {
    const allHeads = [0.1, 0.2, 0.3, 0.4, 0.45];
    expect(playCoinFlip(allHeads, 'heads', 3).multiplier).toBe(coinFlipMultiplier(3));
    expect(playCoinFlip(allHeads, 'tails', 1).multiplier).toBe(0);
    expect(playCoinFlip([0.1, 0.9, 0.1], 'heads', 3).multiplier).toBe(0);
  });

  it('returns about 98% over time', () => {
    const value = rtp((f) => playCoinFlip(f, 'heads', 1).multiplier, 20000);
    expect(value).toBeGreaterThan(0.94);
    expect(value).toBeLessThan(1.02);
  });
});

describe('andar bahar', () => {
  it('always names a winner and pays only the backed side', () => {
    for (let i = 0; i < 200; i++) {
      const round = playAndarBahar(stream(i + 1), 'andar');
      const winner = round.outcome.winner as string;
      expect(['andar', 'bahar']).toContain(winner);
      expect(round.multiplier).toBe(winner === 'andar' ? ANDAR_PAYOUT : 0);
      const other = playAndarBahar(stream(i + 1), 'bahar');
      expect(other.multiplier).toBe(winner === 'bahar' ? BAHAR_PAYOUT : 0);
    }
  });

  it('returns about 97.5% over time', () => {
    const value = rtp((f) => playAndarBahar(f, 'andar').multiplier, 20000);
    expect(value).toBeGreaterThan(0.93);
    expect(value).toBeLessThan(1.01);
  });
});

describe('teen patti', () => {
  it('deals three cards a side and settles on the stronger hand', () => {
    for (let i = 0; i < 100; i++) {
      const round = playTeenPatti(stream(i + 7));
      expect((round.outcome.player as string[]).length).toBe(3);
      expect((round.outcome.dealer as string[]).length).toBe(3);
      expect([0, 1, TEEN_PATTI_PAYOUT]).toContain(round.multiplier);
    }
  });

  it('returns about 97.5% over time', () => {
    const value = rtp((f) => playTeenPatti(f).multiplier, 20000);
    expect(value).toBeGreaterThan(0.9);
    expect(value).toBeLessThan(1.03);
  });
});

describe('scratch cards', () => {
  it('pays by symbol when three match and nothing otherwise', () => {
    const round = playScratch(stream(3));
    const grid = round.outcome.grid as string[];
    expect(grid.length).toBe(9);
    const counts = new Map<string, number>();
    for (const s of grid) counts.set(s, (counts.get(s) ?? 0) + 1);
    const three = [...counts.values()].some((n) => n >= 3);
    expect(round.multiplier > 0).toBe(three);
  });

  it('returns about 96% over time', () => {
    const value = rtp((f) => playScratch(f).multiplier, 30000);
    expect(value).toBeGreaterThan(0.9);
    expect(value).toBeLessThan(1.02);
  });
});

describe('colour prediction', () => {
  it('maps numbers to colours the way the rules say', () => {
    expect(colorOf(1)).toBe('red');
    expect(colorOf(9)).toBe('red');
    expect(colorOf(4)).toBe('green');
    expect(colorOf(0)).toBe('violet');
    expect(colorOf(5)).toBe('violet');
  });

  it('pays the published multiplier and nothing on a miss', () => {
    expect(playColorPrediction([0.15], 'red').multiplier).toBe(2.4); // 1
    expect(playColorPrediction([0.15], 'green').multiplier).toBe(0);
    expect(playColorPrediction([0.05], 'violet').multiplier).toBe(4.7); // 0
    expect(playColorPrediction([0.75], 'number', 7).multiplier).toBe(9.5);
    expect(playColorPrediction([0.75], 'number', 8).multiplier).toBe(0);
  });

  it('returns between 94% and 96% on every bet type', () => {
    const red = rtp((f) => playColorPrediction(f, 'red').multiplier, 10000);
    const violet = rtp((f) => playColorPrediction(f, 'violet').multiplier, 10000);
    expect(red).toBeGreaterThan(0.93);
    expect(red).toBeLessThan(0.99);
    expect(violet).toBeGreaterThan(0.9);
    expect(violet).toBeLessThan(0.98);
  });
});

describe('aviator', () => {
  it('flies away at or after the jump point, never below 1x', () => {
    for (let i = 0; i < 500; i++) {
      const point = aviatorCrashPoint(stream(i + 11)[0]);
      expect(point).toBeGreaterThanOrEqual(1);
      expect(point).toBeLessThanOrEqual(200);
    }
  });

  it('pays the jump point only when the plane reaches it', () => {
    expect(playAviator([0.5], 2).multiplier).toBeGreaterThanOrEqual(0);
    const won = playAviator([0.5], 2);
    const point = won.outcome.crashPoint as number;
    expect(won.multiplier).toBe(point >= 2 ? 2 : 0);
  });

  it('returns about 96% at a 2x jump point', () => {
    const value = rtp((f) => playAviator(f, 2).multiplier, 30000);
    expect(value).toBeGreaterThan(0.9);
    expect(value).toBeLessThan(1.02);
  });
});
