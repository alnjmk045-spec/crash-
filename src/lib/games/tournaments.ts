/**
 * FORTRESS V4.0 — weekly tournaments (pure logic).
 *
 * Every skill game has one tournament per Cairo week (Saturday 00:00 to the
 * next Saturday 00:00). There is nothing to create and nothing stored:
 * standings and badges are computed from sessions the server already verified.
 *
 * No prizes. Nothing here awards points or touches a balance. The result of a
 * tournament is a rank and a badge, and both are derived on read.
 */
import { isCasinoType } from '@/lib/games/library';

const TZ = 'Africa/Cairo';

export const BADGE_KINDS = ['WINNER', 'PODIUM', 'PARTICIPANT'] as const;
export type BadgeKind = (typeof BADGE_KINDS)[number];

function cairoLocal(d: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
    weekday: 'short'
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return {
    y: Number(get('year')),
    m: Number(get('month')),
    d: Number(get('day')),
    h: Number(get('hour')),
    mi: Number(get('minute')),
    s: Number(get('second')),
    wd
  };
}

/** Milliseconds Cairo is ahead of UTC at the given instant. */
function offsetMs(d: Date): number {
  const l = cairoLocal(d);
  return Date.UTC(l.y, l.m - 1, l.d, l.h, l.mi, l.s) - Math.floor(d.getTime() / 1000) * 1000;
}

/** The instant of 00:00 Cairo time on the given Cairo calendar date. */
function cairoMidnight(y: number, m: number, d: number): Date {
  const naive = Date.UTC(y, m - 1, d);
  let guess = new Date(naive - offsetMs(new Date(naive)));
  guess = new Date(naive - offsetMs(guess)); // second pass settles a DST edge
  return guess;
}

export type Week = { start: Date; end: Date };

/** The Cairo week (Saturday start) that contains `now`. `end` is exclusive. */
export function weekBounds(now: Date = new Date()): Week {
  const l = cairoLocal(now);
  const sinceSat = (l.wd + 1) % 7; // Sat 0, Sun 1, ... Fri 6
  const start = cairoMidnight(l.y, l.m, l.d - sinceSat);
  const end = cairoMidnight(l.y, l.m, l.d - sinceSat + 7);
  return { start, end };
}

export function previousWeek(w: Week): Week {
  return weekBounds(new Date(w.start.getTime() - 3600_000));
}

/** Skill games only. Casino games never get a tournament. */
export function tournamentEligible(type: string): boolean {
  return !isCasinoType(type) && type !== 'DAILY_CHALLENGE';
}

export type WeekSession = { userId: string; score: number; submittedAt: Date };

export type Standing = { userId: string; best: number; at: Date; rank: number };

/**
 * One row per player: their best verified score in the window. Ties go to the
 * player who reached the score first. Ranks are 1-based and unique.
 */
export function rankStandings(sessions: WeekSession[], week: Week): Standing[] {
  const best = new Map<string, { best: number; at: Date }>();
  for (const s of sessions) {
    if (s.submittedAt < week.start || s.submittedAt >= week.end) continue;
    const cur = best.get(s.userId);
    if (!cur || s.score > cur.best || (s.score === cur.best && s.submittedAt < cur.at)) {
      best.set(s.userId, { best: s.score, at: s.submittedAt });
    }
  }
  return [...best.entries()]
    .map(([userId, v]) => ({ userId, ...v }))
    .sort((a, b) => b.best - a.best || a.at.getTime() - b.at.getTime() || a.userId.localeCompare(b.userId))
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

/** A winner needs someone to beat. Below this many entrants everyone is just a participant. */
export const MIN_ENTRANTS_FOR_PLACES = 3;

export function badgeForRank(rank: number, entrants: number = MIN_ENTRANTS_FOR_PLACES): BadgeKind {
  if (entrants < MIN_ENTRANTS_FOR_PLACES) return 'PARTICIPANT';
  if (rank === 1) return 'WINNER';
  if (rank <= 3) return 'PODIUM';
  return 'PARTICIPANT';
}

export type EarnedBadge = { gameSlug: string; weekStart: Date; kind: BadgeKind; rank: number; of: number };

/** Badges a member earned in weeks that have finished. The running week earns nothing yet. */
export function badgesFor(
  userId: string,
  bySlug: Map<string, WeekSession[]>,
  weeks: Week[],
  now: Date = new Date()
): EarnedBadge[] {
  const out: EarnedBadge[] = [];
  for (const [gameSlug, sessions] of bySlug) {
    for (const w of weeks) {
      if (w.end > now) continue;
      const standings = rankStandings(sessions, w);
      const mine = standings.find((s) => s.userId === userId);
      if (mine) out.push({ gameSlug, weekStart: w.start, kind: badgeForRank(mine.rank, standings.length), rank: mine.rank, of: standings.length });
    }
  }
  return out.sort((a, b) => b.weekStart.getTime() - a.weekStart.getTime() || a.rank - b.rank);
}

/** The last `n` weeks, newest first, starting with the one that contains `now`. */
export function recentWeeks(n: number, now: Date = new Date()): Week[] {
  const weeks: Week[] = [];
  let w = weekBounds(now);
  for (let i = 0; i < n; i++) {
    weeks.push(w);
    w = previousWeek(w);
  }
  return weeks;
}

/** The Cairo calendar day that contains `now`. `end` is exclusive. */
export function dayBounds(now: Date = new Date()): Week {
  const l = cairoLocal(now);
  return { start: cairoMidnight(l.y, l.m, l.d), end: cairoMidnight(l.y, l.m, l.d + 1) };
}

/** Cairo calendar date (YYYY-MM-DD) of an instant, used to count distinct days played. */
export function cairoDateKey(d: Date): string {
  const l = cairoLocal(d);
  return `${l.y}-${String(l.m).padStart(2, '0')}-${String(l.d).padStart(2, '0')}`;
}
