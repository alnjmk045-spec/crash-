/**
 * Game performance monitoring (pure). Health per game, computed from recorded
 * sessions only. A game with no rounds reports no rounds; no flag is invented.
 *
 * Not covered, because nothing records it: submissions the server rejected
 * (bad replay, bad flips, bad signature). Those throw an error and leave no
 * row, so they cannot be counted here.
 */
export const ABANDONED_AFTER_MS = 20 * 60_000; // sessions expire after 15 minutes
export const MIN_ROUNDS_FOR_FLAGS = 10;
export const MAX_SCORE_SHARE_FLAG = 0.3;
export const ABANDON_SHARE_FLAG = 0.6;

export type MonitorSession = {
  gameSlug: string;
  status: string;
  score: number;
  maxScore: number;
  durationMs: number;
  startedAt: Date;
};

export type HealthFlag = 'MANY_MAX_SCORES' | 'HIGH_ABANDON_RATE' | 'NO_ROUNDS_7D';

export type GameHealth = {
  slug: string;
  rounds24h: number;
  rounds7d: number;
  finished7d: number;
  abandonedShare: number | null;
  avgDurationSec: number;
  p95DurationSec: number;
  maxScoreShare: number | null;
  flags: HealthFlag[];
};

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx]!;
}

export function gameHealth(slugs: string[], sessions: MonitorSession[], now: Date = new Date()): GameHealth[] {
  const d1 = now.getTime() - 86_400_000;
  const d7 = now.getTime() - 7 * 86_400_000;
  return slugs.map((slug) => {
    const mine = sessions.filter((s) => s.gameSlug === slug && s.startedAt.getTime() >= d7);
    const finished = mine.filter((s) => s.status === 'SUBMITTED');
    // Only sessions old enough to have expired count as abandoned; a round in progress is not.
    const settled = mine.filter((s) => s.status !== 'STARTED' || now.getTime() - s.startedAt.getTime() > ABANDONED_AFTER_MS);
    const abandoned = settled.filter((s) => s.status !== 'SUBMITTED');
    const durations = finished.map((s) => s.durationMs).sort((a, b) => a - b);
    const maxed = finished.filter((s) => s.maxScore > 0 && s.score >= s.maxScore);

    const abandonedShare = settled.length ? abandoned.length / settled.length : null;
    const maxScoreShare = finished.length ? maxed.length / finished.length : null;
    const flags: HealthFlag[] = [];
    if (mine.length === 0) flags.push('NO_ROUNDS_7D');
    if (finished.length >= MIN_ROUNDS_FOR_FLAGS && maxScoreShare! >= MAX_SCORE_SHARE_FLAG) flags.push('MANY_MAX_SCORES');
    if (settled.length >= MIN_ROUNDS_FOR_FLAGS && abandonedShare! >= ABANDON_SHARE_FLAG) flags.push('HIGH_ABANDON_RATE');

    return {
      slug,
      rounds24h: mine.filter((s) => s.startedAt.getTime() >= d1).length,
      rounds7d: mine.length,
      finished7d: finished.length,
      abandonedShare: abandonedShare === null ? null : Math.round(abandonedShare * 100) / 100,
      avgDurationSec: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length / 1000) : 0,
      p95DurationSec: Math.round(percentile(durations, 95) / 1000),
      maxScoreShare: maxScoreShare === null ? null : Math.round(maxScoreShare * 100) / 100,
      flags
    };
  });
}
