import { prisma } from '@/lib/db';
import { MEMBER_PAYOUT_WHERE } from '@/lib/payouts';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError } from '@/lib/http';
import { expireStaleSubscriptions } from '@/lib/membership';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Collapse a per-currency groupBy into rows the screen can label individually. */
function byCurrency(rows: { currency: string; _sum: { amountCents: number | null } }[]) {
  return rows
    .map((r) => ({ currency: r.currency, cents: r._sum.amountCents ?? 0 }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
}

/**
 * The money page.
 *
 * Answers the only questions an owner actually has: what came in, what is
 * recurring, what is waiting on me, and what do I owe creators.
 */
export async function GET() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'settings.read');
    await expireStaleSubscriptions().catch(() => null);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const last30 = new Date(now.getTime() - 30 * 24 * 3600 * 1000);

    const [
      paidAll,
      paidThisMonth,
      paidLast30,
      activeSubs,
      pendingOrders,
      earningsPending,
      earningsPaid,
      payoutsRequested,
      adSpend,
      byTier
    ] = await Promise.all([
      prisma.paymentOrder.aggregate({ where: { status: 'PAID' }, _sum: { amountCents: true }, _count: true }),
      prisma.paymentOrder.aggregate({ where: { status: 'PAID', reviewedAt: { gte: monthStart } }, _sum: { amountCents: true }, _count: true }),
      prisma.paymentOrder.aggregate({ where: { status: 'PAID', reviewedAt: { gte: last30 } }, _sum: { amountCents: true } }),
      prisma.subscription.count({ where: { status: 'ACTIVE', endsAt: { gt: now } } }),
      prisma.paymentOrder.count({ where: { status: 'AWAITING_REVIEW' } }),
      // Creator money is kept per currency (content earnings are USD, manual
      // credits EGP), so these are grouped rather than summed into one figure.
      prisma.earningsLedger.groupBy({ by: ['currency'], where: { status: 'PENDING' }, _sum: { amountCents: true } }),
      prisma.earningsLedger.groupBy({ by: ['currency'], where: { status: 'PAID' }, _sum: { amountCents: true } }),
      prisma.payout.groupBy({
        by: ['currency'],
        where: { status: { in: ['REQUESTED', 'APPROVED'] }, ...MEMBER_PAYOUT_WHERE },
        _sum: { amountCents: true }
      }),
      prisma.campaign.aggregate({ _sum: { spentCents: true } }),
      prisma.subscription.groupBy({
        by: ['tier'],
        where: { status: 'ACTIVE', endsAt: { gt: now } },
        _count: true,
        _sum: { priceCents: true }
      })
    ]);

    // Daily paid revenue for the last 14 days, zero-filled so the chart has no gaps.
    const recentOrders = await prisma.paymentOrder.findMany({
      where: { status: 'PAID', reviewedAt: { gte: new Date(now.getTime() - 14 * 24 * 3600 * 1000) } },
      select: { reviewedAt: true, amountCents: true }
    });
    const buckets = new Map<string, number>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 3600 * 1000);
      buckets.set(d.toISOString().slice(0, 10), 0);
    }
    for (const o of recentOrders) {
      const key = (o.reviewedAt ?? now).toISOString().slice(0, 10);
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + o.amountCents);
    }

    const topBuyers = await prisma.paymentOrder.groupBy({
      by: ['userId'],
      where: { status: 'PAID' },
      _sum: { amountCents: true },
      _count: true,
      orderBy: { _sum: { amountCents: 'desc' } },
      take: 8
    });
    const buyers = await prisma.user.findMany({
      where: { id: { in: topBuyers.map((b) => b.userId) } },
      select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } }
    });
    const buyerMap = new Map(buyers.map((b) => [b.id, b]));

    return ok({
      revenue: {
        allTimeCents: paidAll._sum.amountCents ?? 0,
        allTimeOrders: paidAll._count,
        thisMonthCents: paidThisMonth._sum.amountCents ?? 0,
        thisMonthOrders: paidThisMonth._count,
        last30Cents: paidLast30._sum.amountCents ?? 0
      },
      memberships: {
        active: activeSubs,
        byTier: byTier.map((t) => ({ tier: t.tier, count: t._count, valueCents: t._sum.priceCents ?? 0 }))
      },
      queue: { pendingOrders },
      creators: {
        owed: byCurrency(earningsPending),
        paid: byCurrency(earningsPaid),
        payoutsRequested: byCurrency(payoutsRequested)
      },
      ads: { spentCents: adSpend._sum.spentCents ?? 0 },
      chart: Array.from(buckets.entries()).map(([date, cents]) => ({ date, cents })),
      topBuyers: topBuyers.map((b) => ({
        userId: b.userId,
        username: buyerMap.get(b.userId)?.username ?? '—',
        displayName: buyerMap.get(b.userId)?.profile?.displayName ?? null,
        // Inline data-URL avatars would bloat this payload; only pass real URLs.
        avatarUrl: (() => {
          const url = buyerMap.get(b.userId)?.profile?.avatarUrl ?? null;
          return url && !url.startsWith('data:') ? url : null;
        })(),
        spentCents: b._sum.amountCents ?? 0,
        orders: b._count
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
