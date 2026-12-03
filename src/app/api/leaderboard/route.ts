import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';
import { getCurrentUser } from '@/lib/auth';
import { withRanks } from '@/lib/leaderboard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TAKE = 50;

type UserLite = {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  country: string | null;
};

async function loadUsers(ids: string[]): Promise<Map<string, UserLite>> {
  if (ids.length === 0) return new Map();
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      username: true,
      profile: { select: { displayName: true, avatarUrl: true, country: true } }
    }
  });
  return new Map(
    users.map((u) => [
      u.id,
      {
        username: u.username,
        displayName: u.profile?.displayName ?? u.username,
        // data-URI avatars can be hundreds of KB: strip them so the board stays light on mobile
        avatarUrl: u.profile?.avatarUrl?.startsWith('data:') ? null : u.profile?.avatarUrl ?? null,
        country: u.profile?.country ?? null
      }
    ])
  );
}

/**
 * Public leaderboards: lifetime points earners and top referrers.
 * When signed in, also returns the caller's own rank on each board.
 */
export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);

    const [pointRows, refRows] = await Promise.all([
      prisma.pointsLedger.groupBy({
        by: ['userId'],
        where: { amount: { gt: 0 } },
        _sum: { amount: true },
        orderBy: { _sum: { amount: 'desc' } },
        take: TAKE
      }),
      prisma.user.groupBy({
        by: ['referredById'],
        where: { referredById: { not: null } },
        _count: { referredById: true },
        orderBy: { _count: { referredById: 'desc' } },
        take: TAKE
      })
    ]);

    const users = await loadUsers([
      ...pointRows.map((r) => r.userId),
      ...refRows.map((r) => r.referredById as string)
    ]);

    const points = withRanks(
      pointRows.map((r) => ({ value: r._sum.amount ?? 0, item: r.userId }))
    ).map(({ rank, value, item }) => ({ rank, points: value, user: users.get(item) ?? null }));

    const referrals = withRanks(
      refRows.map((r) => ({ value: r._count.referredById, item: r.referredById as string }))
    ).map(({ rank, value, item }) => ({ rank, referrals: value, user: users.get(item) ?? null }));

    let mine: { points: { rank: number; points: number } | null; referrals: { rank: number; referrals: number } | null } | null = null;
    if (me) {
      const [myPointsRow, myRefCount] = await Promise.all([
        prisma.pointsLedger.aggregate({ where: { userId: me.id, amount: { gt: 0 } }, _sum: { amount: true } }),
        prisma.user.count({ where: { referredById: me.id } })
      ]);
      const myPoints = myPointsRow._sum.amount ?? 0;
      const [greaterPoints, greaterRefs] = await Promise.all([
        prisma.$queryRaw<{ n: bigint }[]>`
          SELECT COUNT(*)::bigint AS n FROM (
            SELECT "userId" FROM "PointsLedger" WHERE amount > 0
            GROUP BY "userId" HAVING SUM(amount) > ${myPoints}
          ) t`,
        prisma.$queryRaw<{ n: bigint }[]>`
          SELECT COUNT(*)::bigint AS n FROM (
            SELECT "referredById" FROM "User" WHERE "referredById" IS NOT NULL
            GROUP BY "referredById" HAVING COUNT(*) > ${myRefCount}
          ) t`
      ]);
      mine = {
        points: { rank: Number(greaterPoints[0]?.n ?? 0) + 1, points: myPoints },
        referrals: { rank: Number(greaterRefs[0]?.n ?? 0) + 1, referrals: myRefCount }
      };
    }

    return ok({ points, referrals, mine });
  } catch (e) {
    return handleError(e);
  }
}
