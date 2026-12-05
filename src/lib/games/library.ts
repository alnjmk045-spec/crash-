/**
 * FORTRESS V4.0 — games library (pure logic).
 *
 * Everything here is deterministic and takes plain rows, so it can be tested
 * without a database. Two rules are enforced in the types themselves:
 *
 *  - Skill results are in POINTS and casino results are in the CASINO balance.
 *    They are never added together: totals are always returned per unit.
 *  - Nothing in this file lets the browser decide an outcome. It only reads
 *    sessions and bets the server already recorded.
 */

export type LibraryCategory = 'casino' | 'arcade' | 'knowledge' | 'puzzle' | 'reaction' | 'daily';
export type BalanceUnit = 'POINTS' | 'CASINO';

export const LIBRARY_CATEGORIES: { key: LibraryCategory; titleAr: string; titleEn: string }[] = [
  { key: 'arcade', titleAr: 'أركيد', titleEn: 'Arcade' },
  { key: 'knowledge', titleAr: 'ذكاء ومعلومات', titleEn: 'Quiz & trivia' },
  { key: 'puzzle', titleAr: 'ألغاز وذاكرة', titleEn: 'Puzzle & memory' },
  { key: 'reaction', titleAr: 'سرعة', titleEn: 'Reaction' },
  { key: 'daily', titleAr: 'تحدي اليوم', titleEn: 'Daily challenge' },
  { key: 'casino', titleAr: 'كازينو', titleEn: 'Casino' }
];

const CATEGORY_BY_TYPE: Record<string, LibraryCategory> = {
  ARCADE: 'arcade',
  QUIZ: 'knowledge',
  TRIVIA: 'knowledge',
  MEMORY: 'puzzle',
  PUZZLE: 'puzzle',
  REACTION: 'reaction',
  DAILY_CHALLENGE: 'daily'
};

export const NEW_GAME_DAYS = 14;

export function isCasinoType(type: string): boolean {
  return type.startsWith('CASINO_');
}

export function categoryOf(type: string): LibraryCategory {
  if (isCasinoType(type)) return 'casino';
  return CATEGORY_BY_TYPE[type] ?? 'puzzle';
}

export function isLibraryCategory(v: unknown): v is LibraryCategory {
  return LIBRARY_CATEGORIES.some((c) => c.key === v);
}

/** The balance a game pays into. Casino never shares a unit with skill games. */
export function unitFor(type: string): BalanceUnit {
  return isCasinoType(type) ? 'CASINO' : 'POINTS';
}

export type GameRow = {
  slug: string;
  titleAr: string;
  titleEn: string;
  description: string;
  type: string;
  icon: string | null;
  pointsReward: number;
  active: boolean;
  createdAt: Date;
};

export type LibraryGame = {
  slug: string;
  titleAr: string;
  titleEn: string;
  description: string;
  type: string;
  icon: string;
  category: LibraryCategory;
  unit: BalanceUnit;
  /** Points per finished round. Always 0 for casino games: they pay nothing from here. */
  pointsReward: number;
  isNew: boolean;
  href: string;
};

export function isNewGame(createdAt: Date, now: Date = new Date(), days = NEW_GAME_DAYS): boolean {
  const age = now.getTime() - createdAt.getTime();
  return age >= 0 && age <= days * 86_400_000;
}

export function toLibraryGame(row: GameRow, now: Date = new Date()): LibraryGame {
  const casino = isCasinoType(row.type);
  return {
    slug: row.slug,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    description: row.description,
    type: row.type,
    icon: row.icon || '🎮',
    category: categoryOf(row.type),
    unit: unitFor(row.type),
    pointsReward: casino ? 0 : row.pointsReward,
    isNew: isNewGame(row.createdAt, now),
    href: casino ? `/casino/${row.slug}` : `/games/${row.slug}`
  };
}

export type LibraryFilter = {
  category?: LibraryCategory;
  q?: string;
  casinoEnabled: boolean;
  onlyNew?: boolean;
  slugs?: string[];
};

export function buildLibrary(rows: GameRow[], filter: LibraryFilter, now: Date = new Date()): LibraryGame[] {
  const q = (filter.q ?? '').trim().toLowerCase();
  const allow = filter.slugs ? new Set(filter.slugs) : null;
  return rows
    .filter((r) => r.active)
    .filter((r) => filter.casinoEnabled || !isCasinoType(r.type))
    .map((r) => toLibraryGame(r, now))
    .filter((g) => !filter.category || g.category === filter.category)
    .filter((g) => !filter.onlyNew || g.isNew)
    .filter((g) => !allow || allow.has(g.slug))
    .filter(
      (g) =>
        !q ||
        g.titleAr.toLowerCase().includes(q) ||
        g.titleEn.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q)
    );
}

export type SessionRow = {
  gameSlug: string;
  status: string;
  score: number;
  maxScore: number;
  durationMs: number;
  startedAt: Date;
  submittedAt: Date | null;
};

/** Most recent first, one entry per game. Sessions that were never submitted still count as "played". */
export function recentlyPlayed(sessions: SessionRow[], limit = 12): { slug: string; lastPlayedAt: Date }[] {
  const seen = new Map<string, Date>();
  for (const s of sessions) {
    const at = s.submittedAt ?? s.startedAt;
    const prev = seen.get(s.gameSlug);
    if (!prev || at > prev) seen.set(s.gameSlug, at);
  }
  return [...seen.entries()]
    .map(([slug, lastPlayedAt]) => ({ slug, lastPlayedAt }))
    .sort((a, b) => b.lastPlayedAt.getTime() - a.lastPlayedAt.getTime())
    .slice(0, Math.max(0, limit));
}

export type BetRow = {
  game: string;
  betPoints: number;
  payoutPoints: number;
  status: string;
  createdAt: Date;
};

export type HistoryEntry = {
  kind: 'skill' | 'casino';
  unit: BalanceUnit;
  gameKey: string;
  at: Date;
  /** Skill: score. Casino: amount paid out. */
  value: number;
  /** Casino only: amount staked. */
  staked: number | null;
  status: string;
};

export function buildHistory(sessions: SessionRow[], bets: BetRow[], limit = 100): HistoryEntry[] {
  const skill: HistoryEntry[] = sessions
    .filter((s) => s.status === 'SUBMITTED')
    .map((s) => ({
      kind: 'skill',
      unit: 'POINTS',
      gameKey: s.gameSlug,
      at: s.submittedAt ?? s.startedAt,
      value: s.score,
      staked: null,
      status: s.status
    }));
  const casino: HistoryEntry[] = bets.map((b) => ({
    kind: 'casino',
    unit: 'CASINO',
    gameKey: b.game,
    at: b.createdAt,
    value: b.payoutPoints,
    staked: b.betPoints,
    status: b.status
  }));
  return [...skill, ...casino].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, Math.max(0, limit));
}

export type UnitTotals = Record<BalanceUnit, { rounds: number; staked: number; returned: number }>;

/**
 * Totals per balance. Casino and skill figures are kept in separate buckets on
 * purpose; there is no combined total anywhere.
 */
export function totalsByUnit(entries: HistoryEntry[]): UnitTotals {
  const out: UnitTotals = {
    POINTS: { rounds: 0, staked: 0, returned: 0 },
    CASINO: { rounds: 0, staked: 0, returned: 0 }
  };
  for (const e of entries) {
    const b = out[e.unit];
    b.rounds += 1;
    b.staked += e.staked ?? 0;
    b.returned += e.value;
  }
  return out;
}

export type GameStats = {
  slug: string;
  rounds: number;
  submitted: number;
  abandoned: number;
  bestScore: number;
  avgScore: number;
  avgDurationSec: number;
  completionRate: number;
};

/** Per-game statistics from real sessions. An empty input gives an empty list, not placeholders. */
export function gameStats(sessions: SessionRow[]): GameStats[] {
  const by = new Map<string, SessionRow[]>();
  for (const s of sessions) {
    const list = by.get(s.gameSlug) ?? [];
    list.push(s);
    by.set(s.gameSlug, list);
  }
  return [...by.entries()]
    .map(([slug, list]) => {
      const done = list.filter((s) => s.status === 'SUBMITTED');
      const sum = (f: (s: SessionRow) => number) => done.reduce((t, s) => t + f(s), 0);
      return {
        slug,
        rounds: list.length,
        submitted: done.length,
        abandoned: list.length - done.length,
        bestScore: done.reduce((m, s) => Math.max(m, s.score), 0),
        avgScore: done.length ? Math.round(sum((s) => s.score) / done.length) : 0,
        avgDurationSec: done.length ? Math.round(sum((s) => s.durationMs) / done.length / 1000) : 0,
        completionRate: Math.round((done.length / list.length) * 100) / 100
      };
    })
    .sort((a, b) => b.rounds - a.rounds);
}

/** Favourites first (stable otherwise), used to order the library for a signed-in member. */
export function favouritesFirst<T extends { slug: string }>(games: T[], favourites: Set<string>): T[] {
  return [...games].sort((a, b) => Number(favourites.has(b.slug)) - Number(favourites.has(a.slug)));
}
