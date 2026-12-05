import { prisma } from './db';

/**
 * Achievement Center data.
 *
 * Progress is computed from the same rows that unlock the achievement, so the
 * bar and the unlock can never disagree. A metric with no source data reports
 * 0 of its target — never a decorative number.
 */

export type AchievementStats = {
  videos: number;
  gamesPlayed: number;
  bestScore: number;
  perfectGames: number;
  gamePoints: number;
  quizSessions: number;
  daysMember: number;
};

export type AchievementRow = {
  code: string;
  titleAr: string;
  titleEn: string;
  description: string;
  icon: string;
  points: number;
  unlocked: boolean;
  unlockedAt: string | null;
  current: number;
  target: number;
  percent: number;
};

/** Which counter moves each known achievement, and to what target. */
export function progressFor(code: string, threshold: number, s: AchievementStats): { current: number; target: number } {
  const target = Math.max(1, threshold || 1);
  switch (code) {
    case 'first_game':
      return { current: s.gamesPlayed, target: 1 };
    case 'perfect_score':
      return { current: s.perfectGames, target: 1 };
    case 'high_score':
      return { current: s.gamePoints, target };
    case 'quiz_master':
      return { current: s.quizSessions, target: 1 };
    case 'first_upload':
      return { current: s.videos, target: 1 };
    case 'creator_10':
      return { current: s.videos, target: 10 };
    case 'veteran_30':
      return { current: s.daysMember, target: 30 };
    default:
      return { current: 0, target };
  }
}

export function percentOf(current: number, target: number): number {
  if (target <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

export async function achievementStats(userId: string): Promise<AchievementStats> {
  const [videos, gamesPlayed, best, gamePoints, quiz, user] = await Promise.all([
    prisma.video.count({ where: { authorId: userId } }),
    prisma.gameSession.count({ where: { userId, submittedAt: { not: null } } }),
    prisma.gameSession.aggregate({ where: { userId, submittedAt: { not: null } }, _max: { score: true } }),
    prisma.pointsLedger.aggregate({ where: { userId, reason: 'GAME_COMPLETED' }, _sum: { amount: true } }),
    prisma.gameSession.count({ where: { userId, submittedAt: { not: null }, game: { slug: 'quiz-challenge' } } }),
    prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } })
  ]);
  return {
    videos,
    gamesPlayed,
    bestScore: best._max.score ?? 0,
    perfectGames: 0,
    gamePoints: Math.max(0, gamePoints._sum.amount ?? 0),
    quizSessions: quiz,
    daysMember: user ? Math.floor((Date.now() - user.createdAt.getTime()) / 86_400_000) : 0
  };
}

/** Whole catalog with this member's progress, unlocked first then by completion. */
export async function achievementCatalog(userId: string) {
  const [defs, unlocked, stats] = await Promise.all([
    prisma.achievement.findMany({ orderBy: [{ points: 'desc' }, { code: 'asc' }] }),
    prisma.userAchievement.findMany({ where: { userId }, select: { achievementId: true, unlockedAt: true } }),
    achievementStats(userId)
  ]);
  const unlockedMap = new Map(unlocked.map((u) => [u.achievementId, u.unlockedAt]));

  const rows: AchievementRow[] = defs.map((d) => {
    const { current, target } = progressFor(d.code, d.threshold, stats);
    const at = unlockedMap.get(d.id) || null;
    return {
      code: d.code,
      titleAr: d.titleAr,
      titleEn: d.titleEn,
      description: d.description,
      icon: d.icon,
      points: d.points,
      unlocked: Boolean(at),
      unlockedAt: at ? at.toISOString() : null,
      current: at ? target : Math.min(current, target),
      target,
      percent: at ? 100 : percentOf(current, target)
    };
  });

  rows.sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.percent - a.percent);
  return {
    achievements: rows,
    summary: {
      total: rows.length,
      unlocked: rows.filter((r) => r.unlocked).length,
      pointsFromUnlocks: rows.filter((r) => r.unlocked).reduce((s, r) => s + r.points, 0)
    }
  };
}
