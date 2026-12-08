import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';
import { isPublicAuthor } from '@/lib/videos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const period = url.searchParams.get('period') === 'week' ? 'week' : 'day';
    const since = new Date(Date.now() - (period === 'week' ? 7 : 1) * 24 * 3600 * 1000);

    const rows = await prisma.casinoBet.groupBy({
      by: ['userId'],
      where: { status: 'SETTLED', createdAt: { gte: since } },
      _sum: { payoutPoints: true, betPoints: true },
      orderBy: { _sum: { payoutPoints: 'desc' } },
      take: 10
    });

    const users = await prisma.user.findMany({
      // Display filter only: a seeded filler account is not a person, so it is
      // not shown on the public board. Scoring, rounds and payouts are untouched.
      where: { id: { in: rows.map((r) => r.userId) }, seeded: false },
      select: { id: true, username: true, verified: true, role: true, isRoot: true, profile: { select: { displayName: true, avatarUrl: true } } }
    });
    const map = new Map(users.map((u) => [u.id, u]));

    return ok({
      period,
      items: rows
        .map((r) => {
          const u = map.get(r.userId);
          if (!u || !isPublicAuthor(u)) return null;
          return {
            username: u.username,
            displayName: u.profile?.displayName || u.username,
            avatarUrl: u.profile?.avatarUrl || null,
            verified: u.verified,
            payout: r._sum.payoutPoints ?? 0,
            staked: r._sum.betPoints ?? 0
          };
        })
        .filter(Boolean)
    });
  } catch (e) {
    return handleError(e);
  }
}
