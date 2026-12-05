/**
 * Responsible play.
 *
 * The platform already caps how many points a day can be earned, but nothing
 * told a player how long they had been sitting there. This is the missing half:
 * a daily play-time budget and a break reminder, both computed from the sessions
 * that actually happened, never from a timer that keeps counting in the
 * background.
 *
 * The reminder is deliberately a reminder. It never blocks a game mid-round,
 * because a hard stop on a losing round is its own kind of harm; it shows the
 * truth (how long you have played) and offers a break.
 */

export const DEFAULT_DAILY_PLAY_MINUTES = 120;
export const DEFAULT_BREAK_AFTER_MINUTES = 45;

export type PlayLimits = {
  /** Minutes of play per Cairo day before the budget is spent. */
  dailyMinutes: number;
  /** Minutes of continuous play before a break is suggested. */
  breakAfterMinutes: number;
};

export type PlayWindow = {
  playedMinutes: number;
  limitMinutes: number;
  remainingMinutes: number;
  /** True once the daily budget is used up. */
  budgetSpent: boolean;
  /** True when a break is worth suggesting. */
  breakDue: boolean;
  sessions: number;
};

function positiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function playLimits(env: Record<string, string | undefined> = process.env): PlayLimits {
  const dailyMinutes = positiveInt(env.PLAY_DAILY_MINUTES, DEFAULT_DAILY_PLAY_MINUTES);
  const breakAfterMinutes = Math.min(
    dailyMinutes,
    positiveInt(env.PLAY_BREAK_MINUTES, DEFAULT_BREAK_AFTER_MINUTES)
  );
  return { dailyMinutes, breakAfterMinutes };
}

/**
 * Turns raw session data into what the player is shown.
 * `playedMs` is the sum of finished session durations today; an open session is
 * counted from its start so the number keeps moving while they play.
 */
export function playWindow(
  input: { playedMs: number; sessions: number },
  limits: PlayLimits = playLimits()
): PlayWindow {
  const playedMinutes = Math.max(0, Math.round((Number(input.playedMs) || 0) / 60000));
  const remainingMinutes = Math.max(0, limits.dailyMinutes - playedMinutes);
  return {
    playedMinutes,
    limitMinutes: limits.dailyMinutes,
    remainingMinutes,
    budgetSpent: remainingMinutes === 0,
    breakDue: playedMinutes >= limits.breakAfterMinutes,
    sessions: Math.max(0, Math.floor(Number(input.sessions) || 0))
  };
}
