import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission, DEPARTMENTS } from '@/lib/rbac';
import { ok, handleError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Read-only oversight data for the management supervisor dashboard. */
export async function GET() {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'supervisor.read');
    const since = new Date(Date.now() - 7 * 86400000);

    const staff = await prisma.staffMember.findMany({
      include: { user: { select: { id: true, username: true, lastLoginAt: true, status: true } } },
      orderBy: { createdAt: 'asc' },
      take: 200
    });
    const ids = staff.map((s) => s.userId);
    const [replies, open, ratings, byStatus, byDept, audit, pending] = await Promise.all([
      prisma.ticketMessage.groupBy({ by: ['userId'], where: { isStaff: true, userId: { in: ids }, createdAt: { gte: since } }, _count: { _all: true } }),
      prisma.supportTicket.groupBy({ by: ['assigneeId'], where: { status: { in: ['OPEN', 'PENDING_USER'] }, assigneeId: { in: ids } }, _count: { _all: true } }),
      prisma.staffRating.groupBy({ by: ['staffId'], where: { staffId: { in: ids } }, _avg: { rating: true }, _count: { _all: true } }),
      prisma.supportTicket.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.supportTicket.groupBy({ by: ['department'], where: { status: { in: ['OPEN', 'PENDING_USER'] } }, _count: { _all: true } }),
      prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 30, include: { actor: { select: { username: true } } } }),
      prisma.balanceRequest.count({ where: { status: 'PENDING' } })
    ]);
    const rep = new Map(replies.map((r) => [r.userId, r._count._all]));
    const opn = new Map(open.map((r) => [r.assigneeId, r._count._all]));
    const rat = new Map(ratings.map((r) => [r.staffId, r]));

    return ok({
      staff: staff.map((s) => ({
        userId: s.userId,
        username: s.user.username,
        department: s.department,
        departmentLabel: DEPARTMENTS[s.department]?.labelAr ?? s.department,
        title: s.title,
        active: s.active && s.user.status === 'ACTIVE',
        lastLoginAt: s.user.lastLoginAt,
        repliesLast7d: rep.get(s.userId) ?? 0,
        openAssigned: opn.get(s.userId) ?? 0,
        ratingAvg: rat.get(s.userId)?._avg.rating ? Math.round((rat.get(s.userId)!._avg.rating ?? 0) * 100) / 100 : null,
        ratingCount: rat.get(s.userId)?._count._all ?? 0
      })),
      tickets: {
        byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])),
        openByDepartment: Object.fromEntries(byDept.map((r) => [r.department ?? 'general', r._count._all]))
      },
      pendingBalanceRequests: pending,
      // Action names and actors only: no metadata, so no personal data leaks into this view.
      activity: audit.map((a) => ({ id: a.id, action: a.action, actor: a.actor?.username ?? 'نظام', targetType: a.targetType, createdAt: a.createdAt }))
    });
  } catch (e) {
    return handleError(e);
  }
}
