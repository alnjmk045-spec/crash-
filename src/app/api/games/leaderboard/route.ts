import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Weekly leaderboard built from submitted sessions in the last 7 days. */
export async function GET(req: Request) {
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
      take: 20
    });

    const users = await prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.userId) } },
      select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } }
    });
    const map = new Map(users.map((u) => [u.id, u]));

    return ok({
      period: 'weekly',
      items: rows.map((r, i) => ({
        rank: i + 1,
        score: r._sum.score ?? 0,
        sessions: r._count._all,
        user: map.get(r.userId)
          ? {
              username: map.get(r.userId)!.username,
              displayName: map.get(r.userId)!.profile?.displayName ?? map.get(r.userId)!.username,
              avatarUrl: map.get(r.userId)!.profile?.avatarUrl ?? null
            }
          : null
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
