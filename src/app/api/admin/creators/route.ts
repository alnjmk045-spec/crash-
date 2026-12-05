import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ApiError, clientIp, handleError, ok, readJson } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Creator management (directive section 6, item 8).
 *
 * A creator is a user with the creator flag on their profile, or anyone who has
 * uploaded at least once. Every number is summed from Video, Follow and
 * EarningsLedger at request time — nothing cached, nothing estimated.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'creators.read');

    // Creator earnings are money, and creators.read is not a financial
    // permission. Without earnings.read the ledger is never queried and the
    // money field is absent from each row rather than zero.
    const canEarnings = hasPermission({ ...actor, permissions: await permissionsFor(actor) }, 'earnings.read');

    const [videoAgg, flagged] = await Promise.all([
      prisma.video.groupBy({
        by: ['authorId'],
        where: { status: { not: 'DELETED' } },
        _count: { _all: true },
        _sum: { viewCount: true, qualifiedViews: true, likeCount: true },
        _max: { createdAt: true }
      }),
      prisma.profile.findMany({ where: { isCreator: true }, select: { userId: true } })
    ]);

    const earningsAgg = canEarnings
      ? await prisma.earningsLedger.groupBy({ by: ['userId', 'status', 'currency'], _sum: { amountCents: true } })
      : [];

    const ids = [...new Set([...videoAgg.map((v) => v.authorId), ...flagged.map((f) => f.userId)])];
    if (ids.length === 0) {
      return ok({ canManage: false, creators: [], totals: { creators: 0, videos: 0, views: 0, qualified: 0, currencies: [] } });
    }

    const [users, followerAgg] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: ids } },
        select: { id: true, username: true, status: true, profile: { select: { displayName: true, isCreator: true, creatorSince: true } } }
      }),
      prisma.follow.groupBy({ by: ['followingId'], where: { followingId: { in: ids } }, _count: { _all: true } })
    ]);

    const byVideo = new Map(videoAgg.map((v) => [v.authorId, v]));
    const followers = new Map(followerAgg.map((f) => [f.followingId, f._count._all]));
    // Money is kept per currency: content earnings are USD, manual credits EGP.
    // Adding the two together would be a made-up number.
    type Bucket = { pending: number; approved: number; paid: number };
    const money = new Map<string, Record<string, Bucket>>();
    for (const row of earningsAgg) {
      const byCur = money.get(row.userId) ?? {};
      const cur = byCur[row.currency] ?? { pending: 0, approved: 0, paid: 0 };
      const cents = row._sum.amountCents ?? 0;
      if (row.status === 'PENDING') cur.pending += cents;
      else if (row.status === 'PAID') cur.paid += cents;
      else if (row.status === 'VERIFIED' || row.status === 'APPROVED' || row.status === 'PAYABLE') cur.approved += cents;
      byCur[row.currency] = cur;
      money.set(row.userId, byCur);
    }

    const creators = users
      .map((u) => {
        const v = byVideo.get(u.id);
        const m = money.get(u.id) ?? {};
        return {
          userId: u.id,
          username: u.username,
          displayName: u.profile?.displayName ?? u.username,
          isCreator: Boolean(u.profile?.isCreator),
          creatorSince: u.profile?.creatorSince ? u.profile.creatorSince.toISOString() : null,
          status: u.status,
          videos: v?._count._all ?? 0,
          views: v?._sum.viewCount ?? 0,
          qualifiedViews: v?._sum.qualifiedViews ?? 0,
          likes: v?._sum.likeCount ?? 0,
          followers: followers.get(u.id) ?? 0,
          lastUploadAt: v?._max.createdAt ? v._max.createdAt.toISOString() : null,
          ...(canEarnings ? { money: m } : {})
        };
      })
      .sort((a, b) => b.views - a.views);

    const perms = await permissionsFor(actor);
    return ok({
      canManage: hasPermission({ ...actor, permissions: perms }, 'creators.manage'),
      canSeeEarnings: canEarnings,
      creators,
      totals: {
        creators: creators.length,
        videos: creators.reduce((a, c) => a + c.videos, 0),
        views: creators.reduce((a, c) => a + c.views, 0),
        qualified: creators.reduce((a, c) => a + c.qualifiedViews, 0),
        currencies: canEarnings ? [...new Set(creators.flatMap((c) => Object.keys(c.money ?? {})))] : []
      }
    });
  } catch (e) {
    return handleError(e);
  }
}

/** The one safe action here: grant or remove the creator flag. Money stays in the earnings pages. */
export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'creators.manage');
    const body = await readJson<Record<string, unknown>>(req);
    const ip = clientIp(req);

    const userId = z.string().min(1).parse(body.userId);
    const isCreator = z.boolean().parse(body.isCreator);

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, username: true } });
    if (!user) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');

    await prisma.profile.upsert({
      where: { userId },
      create: { userId, displayName: user.username, isCreator, creatorSince: isCreator ? new Date() : null },
      update: { isCreator, creatorSince: isCreator ? new Date() : null }
    });
    await audit({
      actorId: actor.id,
      action: 'USER_UPDATE',
      targetType: 'creator',
      targetId: userId,
      metadata: { isCreator },
      ip
    });
    return ok({ updated: true, userId, isCreator });
  } catch (e) {
    return handleError(e);
  }
}
