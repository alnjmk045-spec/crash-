import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { demoPress, drawDemoCrashPoint, msToReach, startDemoRound } from '../src/lib/club/crash-demo';

/**
 * The demo round exists so a visitor can try crash without an account. The
 * thing that matters is that it cannot touch money: it draws, prices and
 * settles in the browser, and there is no path from it to a round row, a wallet
 * or the network.
 */

describe('the demo round', () => {
  it('draws a crash point the game can be played at', () => {
    for (const rand of [0, 0.029, 0.03, 0.5, 0.9, 0.999999]) {
      const crash = drawDemoCrashPoint(rand);
      expect(crash).toBeGreaterThanOrEqual(1);
      expect(crash).toBeLessThanOrEqual(1000);
      expect(Math.round(crash * 100)).toBeCloseTo(crash * 100, 6);
    }
    expect(drawDemoCrashPoint(0.01)).toBe(1);
    expect(drawDemoCrashPoint(0.5)).toBe(1.94);
  });

  it('starts a round that ends when the curve reaches its crash point', () => {
    const now = 1_000_000;
    const { round, endsAt } = startDemoRound(500, now, 0.5);
    expect(round.crashPoint).toBe(1.94);
    expect(round.stake).toBe(500);
    expect(endsAt).toBe(now + msToReach(1.94));
  });

  it('pays a press before the crash and nothing at or after it', () => {
    const now = 1_000_000;
    const { round } = startDemoRound(1000, now, 0.5);
    const early = demoPress(round, now + msToReach(1.5));
    expect(early.won).toBe(true);
    expect(early.multiplier).toBeLessThan(round.crashPoint);
    expect(early.payout).toBe(Math.floor(1000 * early.multiplier));
    expect(demoPress(round, now + msToReach(round.crashPoint)).payout).toBe(0);
    expect(demoPress(round, now + msToReach(round.crashPoint) + 1000).payout).toBe(0);
  });

  it('is pure: it cannot reach the wallet, the database or the network', () => {
    // Comments may say what the module does not do; the code must not do it.
    const src = readFileSync('src/lib/club/crash-demo.ts', 'utf8')
      .split('\n')
      .filter((line) => !line.trim().startsWith('*') && !line.trim().startsWith('//') && !line.trim().startsWith('/*'))
      .join('\n');
    for (const forbidden of ['fetch(', 'api(', '@prisma', '@/lib/db', 'wallet', 'clubGameRound']) {
      expect(src.includes(forbidden), `crash-demo.ts must not reference ${forbidden}`).toBe(false);
    }
  });

  it('is started and finished in the browser, with no request in that path', () => {
    const src = readFileSync('src/components/club/PlayClient.tsx', 'utf8');
    const from = src.indexOf('function startCrashDemo()');
    const to = src.indexOf('async function startCrash()');
    expect(from).toBeGreaterThan(-1);
    expect(to).toBeGreaterThan(from);
    const demoBody = src.slice(from, to);
    expect(demoBody.includes('api(')).toBe(false);
    expect(demoBody.includes('fetch(')).toBe(false);

    // And the demo branch of the press returns before it can reach the server.
    const cashFrom = src.indexOf('async function cashOutCrash()');
    const cashTo = src.indexOf('setBusy(true)', cashFrom);
    const cashDemo = src.slice(cashFrom, cashTo);
    expect(cashDemo.includes('api(')).toBe(false);
    expect(cashDemo.includes('return;')).toBe(true);
  });
});
