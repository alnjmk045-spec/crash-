import { prisma } from './db';
import { fillDays, growthPercent } from './creator';
import { vipProgress } from './levels';

/**
 * Member-level analytics and the unified activity timeline.
 *
 * Everything is read from existing tables (ledgers, sessions, posts, follows,
 * achievements). Nothing is estimated: a metric with no rows is reported as 0
 * and the UI says "no data yet" rather than inventing a number.
 */

export const ACTIVITY_TYPES = ['all', 'post', 'comment', 'game', 'achievement', 'points', 'follow'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export type ActivityItem = {
  id: string;
  type: Exclude<ActivityType, 'all'>;
  title: string;
  detail?: string | null;
  href?: string | null;
  points?: number | null;
  at: string;
};

/** Consecutive days with a MemberDay row, counting back from today. */
export function streakFromDays(days: string[], today: string): number {
  const set = new Set(days);
  let streak = 0;
  const cursor = new Date(`${today}T00:00:00.000Z`);
  // Today not yet visited still keeps yesterday's streak alive.
  if (!set.has(today)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  for (;;) {
    const key = cursor.toISOString().slice(0, 10);
    if (!set.has(key)) break;
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (streak > 3650) break;
  }
  return streak;
}

export async function memberAnalytics(userId: string, days = 30) {
  const now = new Date();
  const since = new Date(now.getTime() - days * 86_400_000);
  const prevSince = new Date(now.getTime() - days * 2 * 86_400_000);
  const today = now.toISOString().slice(0, 10);

  const [user, pointsRows, prevPoints, byReason, watch, games, posts, comments, followers, achievements, dayRows, likesGiven] =
    await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { pointsBalance: true, createdAt: true } }),
      prisma.$queryRaw<{ day: Date; value: bigint }[]>`
        SELECT date_trunc('day', "createdAt") AS day, SUM(amount)::bigint AS value
        FROM "PointsLedger"
        WHERE "userId" = ${userId} AND "createdAt" >= ${since} AND amount > 0
        GROUP BY 1 ORDER BY 1`,
      prisma.pointsLedger.aggregate({ where: { userId, createdAt: { gte: prevSince, lt: since }, amount: { gt: 0 } }, _sum: { amount: true } }),
      prisma.pointsLedger.groupBy({
        by: ['reason'],
        where: { userId, createdAt: { gte: since }, amount: { gt: 0 } },
        _sum: { amount: true },
        orderBy: { _sum: { amount: 'desc' } },
        take: 6
      }),
      prisma.viewEvent.aggregate({ where: { userId, createdAt: { gte: since } }, _sum: { watchedSeconds: true }, _count: { _all: true } }),
      prisma.gameSession.count({ where: { userId, submittedAt: { gte: since } } }),
      prisma.post.count({ where: { authorId: userId, status: 'PUBLISHED', createdAt: { gte: since } } }),
      prisma.postComment.count({ where: { authorId: userId, createdAt: { gte: since } } }),
      prisma.follow.count({ where: { followingId: userId, createdAt: { gte: since } } }),
      prisma.userAchievement.count({ where: { userId } }),
      prisma.memberDay.findMany({ where: { userId }, orderBy: { day: 'desc' }, take: 60, select: { day: true } }),
      prisma.postLike.count({ where: { userId, createdAt: { gte: since } } })
    ]);

  if (!user) return null;

  const series = fillDays(
    pointsRows.map((r) => ({ day: new Date(r.day).toISOString().slice(0, 10), value: Number(r.value) })),
    days,
    now
  );
  const earned = series.reduce((s, p) => s + p.value, 0);
  const prevEarned = prevPoints._sum.amount ?? 0;

  return {
    days,
    pointsBalance: user.pointsBalance,
    level: vipProgress(user.pointsBalance),
    memberSince: user.createdAt.toISOString(),
    streakDays: streakFromDays(dayRows.map((d) => d.day), today),
    series,
    totals: {
      earned,
      watchSeconds: watch._sum.watchedSeconds ?? 0,
      videosWatched: watch._count._all,
      gamesPlayed: games,
      posts,
      comments,
      likesGiven,
      newFollowers: followers,
      achievements
    },
    growth: { earned: growthPercent(prevEarned, earned) },
    byReason: byReason.map((r) => ({ reason: r.reason, points: r._sum.amount ?? 0 }))
  };
}

/**
 * Unified timeline: the member's own actions across the platform, newest first.
 * Each source is read with a bounded limit, merged and sorted in memory — the
 * page never scans a full table.
 */
export async function activityFeed(userId: string, opts?: { type?: ActivityType; take?: number; before?: string | null }) {
  const type = opts?.type ?? 'all';
  const take = Math.min(Math.max(opts?.take ?? 30, 1), 60);
  const before = opts?.before ? new Date(opts.before) : null;
  const perSource = type === 'all' ? take : take;
  const timeWhere = before ? { lt: before } : undefined;

  const items: ActivityItem[] = [];

  if (type === 'all' || type === 'post') {
    const rows = await prisma.post.findMany({
      where: { authorId: userId, ...(timeWhere ? { createdAt: timeWhere } : {}) },
      orderBy: { createdAt: 'desc' },
      take: perSource,
      select: { id: true, body: true, createdAt: true, status: true }
    });
    for (const r of rows) {
      items.push({
        id: `post:${r.id}`,
        type: 'post',
        title: r.status === 'REMOVED' ? 'منشور محذوف / Removed post' : 'منشور / Post',
        detail: r.body.slice(0, 120),
        href: `/community/post/${r.id}`,
        at: r.createdAt.toISOString()
      });
    }
  }

  if (type === 'all' || type === 'comment') {
    const rows = await prisma.postComment.findMany({
      where: { authorId: userId, ...(timeWhere ? { createdAt: timeWhere } : {}) },
      orderBy: { createdAt: 'desc' },
      take: perSource,
      select: { id: true, body: true, postId: true, createdAt: true }
    });
    for (const r of rows) {
      items.push({
        id: `comment:${r.id}`,
        type: 'comment',
        title: 'تعليق / Comment',
        detail: r.body.slice(0, 120),
        href: `/community/post/${r.postId}`,
        at: r.createdAt.toISOString()
      });
    }
  }

  if (type === 'all' || type === 'game') {
    const rows = await prisma.gameSession.findMany({
      where: { userId, submittedAt: { not: null }, ...(timeWhere ? { submittedAt: timeWhere } : {}) },
      orderBy: { submittedAt: 'desc' },
      take: perSource,
      select: { id: true, score: true, submittedAt: true, game: { select: { slug: true, titleAr: true, titleEn: true } } }
    });
    for (const r of rows) {
      items.push({
        id: `game:${r.id}`,
        type: 'game',
        title: `لعبة: ${r.game.titleAr}`,
        detail: `النتيجة ${r.score}`,
        href: `/games/${r.game.slug}`,
        at: (r.submittedAt as Date).toISOString()
      });
    }
  }

  if (type === 'all' || type === 'achievement') {
    const rows = await prisma.userAchievement.findMany({
      where: { userId, ...(timeWhere ? { unlockedAt: timeWhere } : {}) },
      orderBy: { unlockedAt: 'desc' },
      take: perSource,
      select: { id: true, unlockedAt: true, achievement: { select: { code: true, titleAr: true, icon: true } } }
    });
    for (const r of rows) {
      items.push({
        id: `achievement:${r.id}`,
        type: 'achievement',
        title: `${r.achievement.icon} ${r.achievement.titleAr}`,
        detail: 'إنجاز مفتوح / Achievement unlocked',
        href: '/achievements',
        at: r.unlockedAt.toISOString()
      });
    }
  }

  if (type === 'all' || type === 'points') {
    const rows = await prisma.pointsLedger.findMany({
      where: { userId, amount: { gt: 0 }, ...(timeWhere ? { createdAt: timeWhere } : {}) },
      orderBy: { createdAt: 'desc' },
      take: perSource,
      select: { id: true, amount: true, reason: true, note: true, createdAt: true }
    });
    for (const r of rows) {
      items.push({
        id: `points:${r.id}`,
        type: 'points',
        title: `+${r.amount} نقطة`,
        detail: r.note || r.reason,
        points: r.amount,
        href: '/account/transactions',
        at: r.createdAt.toISOString()
      });
    }
  }

  if (type === 'all' || type === 'follow') {
    const rows = await prisma.follow.findMany({
      where: { followerId: userId, ...(timeWhere ? { createdAt: timeWhere } : {}) },
      orderBy: { createdAt: 'desc' },
      take: perSource,
      select: { id: true, createdAt: true, following: { select: { username: true } } }
    });
    for (const r of rows) {
      items.push({
        id: `follow:${r.id}`,
        type: 'follow',
        title: 'متابعة جديدة / New follow',
        detail: `@${r.following.username}`,
        href: `/u/${r.following.username}`,
        at: r.createdAt.toISOString()
      });
    }
  }

  items.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const page = items.slice(0, take);
  const nextCursor = items.length > take ? page[page.length - 1]!.at : null;
  return { items: page, nextCursor };
}
