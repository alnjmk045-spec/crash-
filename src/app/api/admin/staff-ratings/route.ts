import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Per-staff support ratings: average, count, distribution and recent comments. */
export async function GET(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'support.read');
    const staffFilter = new URL(req.url).searchParams.get('staffId');

    const groups = await prisma.staffRating.groupBy({
      by: ['staffId'],
      _avg: { rating: true },
      _count: { _all: true },
      _max: { createdAt: true }
    });
    const recent = await prisma.staffRating.findMany({
      where: staffFilter ? { staffId: staffFilter } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 40
    });
    const dist = await prisma.staffRating.groupBy({ by: ['staffId', 'rating'], _count: { _all: true } });

    const ticketIds = [...new Set(recent.map((r) => r.ticketId))];
    const userIds = [...new Set([...groups.map((g) => g.staffId), ...recent.map((r) => r.customerId)])];
    const [tickets, users] = await Promise.all([
      prisma.supportTicket.findMany({ where: { id: { in: ticketIds } }, select: { id: true, subject: true } }),
      prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, username: true } })
    ]);
    const name = new Map(users.map((u) => [u.id, u.username]));
    const subject = new Map(tickets.map((t) => [t.id, t.subject]));

    const staff = groups
      .map((g) => ({
        staffId: g.staffId,
        username: name.get(g.staffId) ?? 'محذوف',
        average: Math.round((g._avg.rating ?? 0) * 100) / 100,
        count: g._count._all,
        lastAt: g._max.createdAt,
        distribution: [1, 2, 3, 4, 5].map((n) => dist.find((d) => d.staffId === g.staffId && d.rating === n)?._count._all ?? 0)
      }))
      .sort((a, b) => b.average - a.average || b.count - a.count);

    return ok({
      staff,
      recent: recent.map((r) => ({
        id: r.id,
        staffId: r.staffId,
        staffUsername: name.get(r.staffId) ?? 'محذوف',
        customer: name.get(r.customerId) ?? 'محذوف',
        ticketId: r.ticketId,
        subject: subject.get(r.ticketId) ?? '',
        rating: r.rating,
        note: r.note,
        createdAt: r.createdAt
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
