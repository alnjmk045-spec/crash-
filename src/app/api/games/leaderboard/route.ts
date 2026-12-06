import { prisma } from '@/lib/db';
import { ok, fail, handleError } from '@/lib/http';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';
import { isPublicAuthor } from '@/lib/videos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Weekly leaderboard built from submitted sessions in the last 7 days. */
export async function GET(req: Request) {
  // Leaderboards are disabled per the owner's decision (see lib/feature-flags).
  if (!LEADERBOARD_ENABLED) return fail(404, 'Not found', 'NOT_FOUND');
  try {
    const slug = new URL(req.url).searchParams.get('game');
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000);

    const rows = await prisma.gameSession.groupBy({
      by: ['userId'],
      where: {
        status: 'SUBMITTED',
        submittedAt: { gte: since },
        ...(slug ? { game: { slug } } : {})
      },
      _sum: { score: true },
      _count: { _all: true },
      orderBy: { _sum: { score: 'desc' } },
      take: 100
    });

    // Public board: handles only, and users who opted out of leaderboards are excluded.
    const users = await prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.userId) } },
      select: { id: true, username: true, role: true, isRoot: true, profile: { select: { showOnLeaderboard: true } } }
    });
    const map = new Map(users.map((u) => [u.id, u]));
    const visible = rows
      .filter((r) => {
        const u = map.get(r.userId);
        if (!u || u.profile?.showOnLeaderboard === false) return false;
        return isPublicAuthor(u);
      })
      .slice(0, 20);

    return ok({
      period: 'weekly',
      items: visible.map((r, i) => ({
        rank: i + 1,
        score: r._sum.score ?? 0,
        sessions: r._count._all,
        user: map.has(r.userId)
          ? {
              username: map.get(r.userId)!.username,
              displayName: map.get(r.userId)!.username,
              avatarUrl: null
            }
          : null
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
