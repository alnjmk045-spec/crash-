/**
 * The club crash curve.
 *
 * Both sides use this file: the browser animates the rise with it and the
 * server prices a cash-out with it, so what the player sees climbing is the
 * same curve the server pays. The curve is pure and depends only on the
 * elapsed milliseconds, which is why the server can recompute it from the
 * round's stored start time and never has to trust the client's clock.
 *
 * multiplierAt(0) is 1.00, and the curve is strictly increasing, so a later
 * press is always worth more than an earlier one until the crash point.
 */

/** Growth rate per second inside the exponent. */
export const CRASH_RATE = 0.2;

/** A round is worth 1.00 at the start, never less. */
export function multiplierAt(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 1;
  return Math.exp(CRASH_RATE * (elapsedMs / 1000));
}

/** How long it takes the rise to reach a multiplier, in milliseconds. */
export function msToReach(multiplier: number): number {
  if (!Number.isFinite(multiplier) || multiplier <= 1) return 0;
  return (Math.log(multiplier) / CRASH_RATE) * 1000;
}

/** Two decimals, truncated: the display never shows more than is paid. */
export function toCents(multiplier: number): number {
  return Math.floor(multiplier * 100) / 100;
}

/** A crash point the game can actually be played at. */
export function normalizeCrashPoint(raw: number): number {
  if (!Number.isFinite(raw) || raw < 1) return 1;
  return toCents(raw);
}

export type CrashSettlement = {
  /** True only when the press came before the crash point. */
  won: boolean;
  /** The multiplier the press was paid at, truncated to two decimals. */
  multiplier: number;
  /** The stake times the multiplier, floored to whole minor units. */
  payout: number;
  /** Where the rise ended, kept for the round record. */
  crashPoint: number;
  /** How long the round had been running when the press arrived. */
  elapsedMs: number;
};

/**
 * Prices a cash-out press. The multiplier at the press is truncated, never
 * rounded up, and a press at or after the crash point pays nothing at all: the
 * round was already over.
 */
export function settleCrash(crashPoint: number, elapsedMs: number, stake: number): CrashSettlement {
  const crash = normalizeCrashPoint(crashPoint);
  const at = multiplierAt(elapsedMs);
  // The epsilon is for floating point at the exact instant the rise reaches the
  // crash point: exp(log(x)) is a hair under x, and without it a press landing
  // on the crash instant would be paid instead of losing.
  if (at + 1e-9 >= crash) {
    return { won: false, multiplier: 0, payout: 0, crashPoint: crash, elapsedMs: Math.max(0, elapsedMs) };
  }
  const multiplier = toCents(at);
  return {
    won: true,
    multiplier,
    payout: Math.floor(stake * multiplier),
    crashPoint: crash,
    elapsedMs: Math.max(0, elapsedMs)
  };
}

/**
 * When a round is over whether or not anybody pressed anything: the moment the
 * rise reaches its crash point, plus a small grace so a press landing in the
 * same instant is not decided by network jitter.
 */
export const CRASH_GRACE_MS = 2000;

/** A backstop for a crash point so high the curve takes minutes to reach it. */
export const CRASH_HARD_CAP_MS = 10 * 60 * 1000;

/** True when the round is certainly lost, so an abandoned one can settle at zero. */
export function crashExpired(crashPoint: number, startedAtMs: number, nowMs: number): boolean {
  const end = startedAtMs + msToReach(normalizeCrashPoint(crashPoint));
  return nowMs > end + CRASH_GRACE_MS || nowMs > startedAtMs + CRASH_HARD_CAP_MS;
}
