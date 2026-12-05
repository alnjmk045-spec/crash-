import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ApiError, clientIp, handleError, ok, readJson } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { notify } from '@/lib/notify';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const OPEN = ['OPEN', 'PENDING_USER'] as const;
/** A complaint that has sat open longer than this is shown as a breach. */
const SLA_HOURS = 24;

/**
 * Complaint management (directive section 6, item 16).
 *
 * A complaint is a support ticket that is still open and either marked urgent,
 * transferred to a department, or past its first-response window. The queue is
 * ordered by what has waited longest, and every row says why it is here.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'support.read');

    const [tickets, staff, counts] = await Promise.all([
      prisma.supportTicket.findMany({
        where: { status: { in: [...OPEN] } },
        orderBy: { createdAt: 'asc' },
        take: 150,
        include: {
          user: { select: { id: true, username: true } },
          _count: { select: { messages: true } },
          messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { body: true, createdAt: true } }
        }
      }),
      prisma.staffMember.findMany({ select: { userId: true, department: true, user: { select: { username: true } } } }),
      prisma.supportTicket.groupBy({ by: ['status'], _count: { _all: true } })
    ]);

    const staffName = new Map(staff.map((s) => [s.userId, s.user.username]));
    const now = Date.now();
    const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

    const rows = tickets
      .map((t) => {
        const ageHours = Math.floor((now - t.createdAt.getTime()) / 3600_000);
        const last = t.messages[0] ?? null;
        const waitingOnUser = t.status === 'PENDING_USER';
        const reasons: string[] = [];
        if (t.priority === 'urgent' || t.priority === 'high') reasons.push('أولوية عالية');
        if (t.department) reasons.push('محوّلة لقسم');
        if (!t.assigneeId) reasons.push('مش متعيّنة لموظف');
        if (ageHours >= SLA_HOURS && !waitingOnUser) reasons.push(`فاتت ${SLA_HOURS} ساعة`);
        return {
          id: t.id,
          subject: t.subject,
          category: t.category,
          status: t.status,
          priority: t.priority,
          department: t.department,
          assignee: t.assigneeId ? staffName.get(t.assigneeId) ?? t.assigneeId : null,
          username: t.user.username,
          userId: t.user.id,
          messages: t._count.messages,
          ageHours,
          lastMessageAt: last ? last.createdAt.toISOString() : null,
          lastMessage: last ? last.body.slice(0, 160) : null,
          reasons
        };
      })
      .filter((r) => r.reasons.length > 0)
      .sort((a, b) => {
        const pa = PRIORITY_RANK[a.priority] ?? 2;
        const pb = PRIORITY_RANK[b.priority] ?? 2;
        if (pa !== pb) return pa - pb;
        return b.ageHours - a.ageHours;
      });

    const perms = await permissionsFor(actor);
    return ok({
      canReply: hasPermission({ ...actor, permissions: perms }, 'support.reply'),
      complaints: rows,
      breached: rows.filter((r) => r.ageHours >= SLA_HOURS).length,
      unassigned: rows.filter((r) => !r.assignee).length,
      counts: counts.map((c) => ({ status: c.status, count: c._count._all })),
      departments: [...new Set(staff.map((s) => s.department))]
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Assign a complaint to a department, or close it with a written reason. */
export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'support.reply');
    const body = await readJson<Record<string, unknown>>(req);
    const ip = clientIp(req);
    const action = z.enum(['assign', 'close']).parse(body.action);
    const ticketId = z.string().min(1).parse(body.ticketId);

    const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, userId: true, subject: true, status: true } });
    if (!ticket) throw new ApiError(404, 'التذكرة غير موجودة', 'NOT_FOUND');

    if (action === 'assign') {
      const department = z.string().min(2).max(40).parse(body.department);
      const assigneeId = typeof body.assigneeId === 'string' && body.assigneeId ? body.assigneeId : actor.id;
      await prisma.supportTicket.update({ where: { id: ticketId }, data: { department, assigneeId } });
      await audit({ actorId: actor.id, action: 'TICKET_TRANSFER', targetType: 'ticket', targetId: ticketId, metadata: { department, assigneeId }, ip });
      return ok({ updated: true, department, assigneeId });
    }

    const note = z.string().min(3).max(300).parse(body.note);
    await prisma.supportTicket.update({ where: { id: ticketId }, data: { status: 'CLOSED' } });
    await prisma.ticketMessage.create({ data: { ticketId, userId: actor.id, body: note, isStaff: true } }).catch(() => null);
    await notify({ userId: ticket.userId, type: 'SUPPORT', title: 'تم إغلاق شكواك', body: note, link: '/support' }).catch(() => null);
    await audit({ actorId: actor.id, action: 'SUPPORT_REPLY', targetType: 'ticket', targetId: ticketId, metadata: { closed: true, note }, ip });
    return ok({ updated: true, status: 'CLOSED' });
  } catch (e) {
    return handleError(e);
  }
}
