import { createHmac } from 'node:crypto';
import { msToReach, normalizeCrashPoint } from '@/lib/club/crash';

/**
 * The shared crash round.
 *
 * One clock for everyone: a round is a slice of wall time, not something a
 * player opens. Its id is the number of complete cycles since the epoch, so two
 * players asking at the same moment always get the same id, and no client keeps
 * its own timer as the source of truth.
 *
 * The point a round ends on is derived from the round id and a server secret,
 * so it is fixed the moment the round exists and cannot be chosen after seeing
 * the bets. The client never receives it before the round is over: the view
 * carries the digest only once the round has ended, and the point is capped so
 * every round finishes inside the run window.
 */

/** Monday 1 Jan 2026, 00:00 UTC. Any fixed instant works; this one is memorable. */
export const ROUND_EPOCH_MS = Date.UTC(2026, 0, 1, 0, 0, 0);

/** Bets are taken for nine seconds, then the rise runs for twenty-four. */
export const BETTING_MS = 9_000;
export const RUN_MS = 24_000;
/** A short breath between the crash and the next countdown. */
export const PAUSE_MS = 3_000;
export const CYCLE_MS = BETTING_MS + RUN_MS + PAUSE_MS;

/** msToReach(100) is about 23s, so every round ends inside RUN_MS. */
export const MAX_ROUND_POINT = 100;

export type RoundPhase = 'betting' | 'running' | 'settling';

export type RoundView = {
  roundId: number;
  phase: RoundPhase;
  /** The server's clock, so a client can correct its own skew. */
  serverNow: number;
  /** Milliseconds left to place a bet. Zero outside the betting window. */
  startsInMs: number;
  /** Milliseconds since the rise began. */
  elapsedMs: number;
  bettingMs: number;
  runMs: number;
  /** Revealed only once the round is over. */
  crashPoint?: number;
  digest?: string;
};

export function roundIdAt(nowMs: number): number {
  return Math.floor((nowMs - ROUND_EPOCH_MS) / CYCLE_MS);
}

export function roundStartMs(roundId: number): number {
  return ROUND_EPOCH_MS + roundId * CYCLE_MS;
}

function secret(): string {
  const configured = process.env.CRASH_ROUND_SECRET;
  // Use a dedicated, high-entropy key; do not silently reuse the auth/session key.
  if (configured && configured.length >= 32) return configured;
  // Never let production rounds share a public, predictable fallback secret.
  if (process.env.NODE_ENV === 'production') {
    throw new Error('CRASH_ROUND_SECRET must be configured with at least 32 characters in production');
  }
  return 'fortress-local-round-secret';
}

/** The commitment for one round. Deterministic: the same round always has it. */
export function roundDigest(roundId: number): string {
  return createHmac('sha256', secret()).update(`crash-round:${roundId}`).digest('hex');
}

/**
 * Where the round ends. A uniform draw through the usual crash distribution, a
 * one percent house edge, then the cap that keeps the round inside its window.
 */
export function roundCrashPoint(roundId: number): number {
  const hex = roundDigest(roundId).slice(0, 13);
  const u = parseInt(hex, 16) / 2 ** 52;
  const raw = 0.99 / (1 - u);
  return Math.min(MAX_ROUND_POINT, normalizeCrashPoint(Math.max(1, raw)));
}

/** How long this round's rise lasts. */
export function roundDurationMs(roundId: number): number {
  return Math.min(RUN_MS, Math.ceil(msToReach(roundCrashPoint(roundId))));
}

export function roundView(nowMs: number = Date.now()): RoundView {
  const roundId = roundIdAt(nowMs);
  const start = roundStartMs(roundId);
  const offset = nowMs - start;
  const base = { roundId, serverNow: nowMs, bettingMs: BETTING_MS, runMs: RUN_MS };

  if (offset < BETTING_MS) {
    return { ...base, phase: 'betting', startsInMs: BETTING_MS - offset, elapsedMs: 0 };
  }
  const elapsed = offset - BETTING_MS;
  const over = elapsed >= roundDurationMs(roundId);
  if (!over) {
    return { ...base, phase: 'running', startsInMs: 0, elapsedMs: elapsed };
  }
  // Over: the point and its digest become readable, and only now.
  return {
    ...base,
    phase: 'settling',
    startsInMs: 0,
    elapsedMs: roundDurationMs(roundId),
    crashPoint: roundCrashPoint(roundId),
    digest: roundDigest(roundId)
  };
}

/** True only while bets are being taken for the round that is about to start. */
export function isBettingWindow(nowMs: number = Date.now()): boolean {
  return roundView(nowMs).phase === 'betting';
}
