import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { cairoDayStart } from '@/lib/command/range';
import { POINTS_RULES } from '@/lib/points-rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Reward management (directive section 6, item 9).
 *
 * One place that shows what a user earns for what, and what each reward stream
 * has actually paid out. The rules are the constants the server awards with;
 * the totals are summed from the ledgers, never estimated.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const dayStart = cairoDayStart(new Date());
    const weekStart = new Date(dayStart.getTime() - 6 * 24 * 3600_000);

    const [pointsToday, pointsWeek, adClaims, adClaimsToday, coupons, couponClaims, redemptions, recentLedger] = await Promise.all([
      prisma.pointsLedger.aggregate({ where: { createdAt: { gte: dayStart }, amount: { gt: 0 } }, _sum: { amount: true }, _count: { _all: true } }),
      prisma.pointsLedger.aggregate({ where: { createdAt: { gte: weekStart }, amount: { gt: 0 } }, _sum: { amount: true }, _count: { _all: true } }),
      prisma.adRewardClaim.aggregate({ _sum: { pointsAwarded: true, rewardAmount: true }, _count: { _all: true } }),
      prisma.adRewardClaim.aggregate({ where: { createdAt: { gte: dayStart } }, _sum: { pointsAwarded: true }, _count: { _all: true } }),
      prisma.coupon.findMany({ select: { id: true, title: true, business: true, active: true, claims: true, maxClaims: true, endsAt: true }, orderBy: { createdAt: 'desc' }, take: 30 }),
      prisma.couponClaim.count(),
      prisma.offerwallRedemption.findMany({ orderBy: { createdAt: 'desc' }, take: 15, include: { user: { select: { username: true } } } }),
      prisma.pointsLedger.findMany({ where: { amount: { gt: 0 } }, orderBy: { createdAt: 'desc' }, take: 20, include: { user: { select: { username: true } } } })
    ]);

    return ok({
      rules: POINTS_RULES,
      points: {
        today: pointsToday._sum.amount ?? 0,
        todayCount: pointsToday._count._all,
        week: pointsWeek._sum.amount ?? 0,
        weekCount: pointsWeek._count._all
      },
      ads: {
        totalPoints: adClaims._sum.pointsAwarded ?? 0,
        totalReward: adClaims._sum.rewardAmount ?? 0,
        totalClaims: adClaims._count._all,
        todayPoints: adClaimsToday._sum.pointsAwarded ?? 0,
        todayClaims: adClaimsToday._count._all
      },
      coupons: coupons.map((c) => ({
        id: c.id,
        title: c.title,
        business: c.business,
        active: c.active,
        claims: c.claims,
        maxClaims: c.maxClaims,
        endsAt: c.endsAt ? c.endsAt.toISOString() : null
      })),
      couponClaims,
      redemptions: redemptions.map((r) => ({
        id: r.id,
        username: r.user.username,
        kind: r.kind,
        credits: r.credits,
        status: r.status,
        createdAt: r.createdAt.toISOString()
      })),
      recent: recentLedger.map((l) => ({
        id: l.id,
        username: l.user.username,
        amount: l.amount,
        reason: l.reason,
        createdAt: l.createdAt.toISOString()
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
