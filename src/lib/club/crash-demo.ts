/**
 * The crash demo.
 *
 * A visitor without an account can still try the game, and the whole round
 * happens in the browser: the crash point is drawn here, the press is priced
 * here, and nothing is written anywhere. This module is pure on purpose, so
 * there is no path from it to the wallet, to a round row, or to the network.
 */

import { multiplierAt, msToReach, normalizeCrashPoint, settleCrash, toCents } from './crash';

/** Same shape as the server's crash point: 3% instant crash, then 0.97/(1-f). */
export function drawDemoCrashPoint(rand: number = Math.random()): number {
  if (rand < 0.03) return 1;
  const raw = 0.97 / (1 - rand);
  return normalizeCrashPoint(Math.min(1000, Math.floor(raw * 100) / 100));
}

export type DemoRound = { crashPoint: number; startedAt: number; stake: number };

/** Starts a demo round in memory. Returns the round and when it will crash. */
export function startDemoRound(stake: number, now: number = Date.now(), rand?: number): { round: DemoRound; endsAt: number } {
  const crashPoint = drawDemoCrashPoint(rand);
  return { round: { crashPoint, startedAt: now, stake }, endsAt: now + msToReach(crashPoint) };
}

/** Prices a demo press. Identical to the server's rule, including the truncation. */
export function demoPress(round: DemoRound, now: number = Date.now()) {
  const elapsed = now - round.startedAt;
  const settled = settleCrash(round.crashPoint, elapsed, round.stake);
  return { ...settled, elapsedMs: elapsed };
}

export { multiplierAt, msToReach, toCents };
