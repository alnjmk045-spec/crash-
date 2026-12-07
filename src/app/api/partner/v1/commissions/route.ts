import { prisma } from '@/lib/db';
import { withPartnerKey } from '@/lib/partner/api-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATUSES = new Set(['PENDING', 'APPROVED', 'REVERSED']);

/**
 * The partner's commission rows, newest first. Read-only: nothing here can
 * approve, reverse or pay a row.
 */
export async function GET(req: Request) {
  return withPartnerKey(req, 'commissions.read', async (ctx) => {
    const url = new URL(req.url);
    const statusParam = (url.searchParams.get('status') || '').toUpperCase();
    const status = STATUSES.has(statusParam) ? (statusParam as 'PENDING' | 'APPROVED' | 'REVERSED') : undefined;
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 50) || 50, 1), 200);

    const rows = await prisma.commissionEntry.findMany({
      where: { partnerId: ctx.partnerId, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        level: true,
        basisPoints: true,
        rateBps: true,
        amountPoints: true,
        status: true,
        createdAt: true,
        approvedAt: true
      }
    });

    const totals = await prisma.commissionEntry.groupBy({
      by: ['status'],
      where: { partnerId: ctx.partnerId },
      _sum: { amountPoints: true },
      _count: { _all: true }
    });

    return {
      commissions: rows,
      totals: totals.map((t) => ({ status: t.status, points: t._sum.amountPoints ?? 0, count: t._count._all }))
    };
  });
}
