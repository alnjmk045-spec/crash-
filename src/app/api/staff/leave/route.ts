import { prisma } from '@/lib/db';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { staffApiContext, hrUserIds } from '@/lib/staff/api';
import { leaveRequestSchema, leaveDecisionSchema, canDecideLeave, canCancelLeave, rangesOverlap } from '@/lib/staff/hr';
import { cairoDateKey, isDateKey } from '@/lib/staff-daily';
import { notifyStaff, notifyMany } from '@/lib/staff/notify';
import { audit } from '@/lib/audit';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET ?scope=mine (default) | queue | person&userId=
 *   mine   — my own requests
 *   queue  — pending requests across the company (reviewers only)
 *   person — one person's requests (self, reviewer or oversight)
 * POST { kind, startDate, endDate, reason } — my own request
 * PATCH { id, decision, note } — approve or reject (reviewers only, never my own)
 */
export async function GET(req: Request) {
  try {
    const ctx = await staffApiContext();
    const url = new URL(req.url);
    const scope = url.searchParams.get('scope') ?? 'mine';

    if (scope === 'queue') {
      if (!ctx.reviewer) return fail(403, 'لا تملك صلاحية مراجعة الإجازات', 'FORBIDDEN');
      const items = await prisma.staffLeaveRequest.findMany({
        where: { status: 'pending' },
        orderBy: { createdAt: 'asc' },
        take: 200,
        include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
      });
      return ok({ items });
    }

    if (scope === 'person') {
      const userId = url.searchParams.get('userId') ?? '';
      if (userId !== ctx.userId && !ctx.reviewer && !ctx.overseer) {
        return fail(403, 'لا تملك صلاحية عرض إجازات هذا الموظف', 'FORBIDDEN');
      }
      const items = await prisma.staffLeaveRequest.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 100
      });
      return ok({ items });
    }

    const items = await prisma.staffLeaveRequest.findMany({
      where: { userId: ctx.userId },
      orderBy: { createdAt: 'desc' },
      take: 100
    });
    return ok({ items, canReview: ctx.reviewer, today: cairoDateKey() });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await staffApiContext();
    if (!ctx.department) return fail(403, 'هذه الميزة لحسابات الموظفين النشطة فقط', 'FORBIDDEN');

    await checkRateLimit(`staff-leave:${ctx.userId}`, 10, 3600);

    const parsed = leaveRequestSchema.safeParse(await readJson(req));
    if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 'VALIDATION');

    const open = await prisma.staffLeaveRequest.findMany({
      where: { userId: ctx.userId, status: { in: ['pending', 'approved'] } },
      select: { startDate: true, endDate: true }
    });
    const clash = open.find((o) => rangesOverlap(o, parsed.data));
    if (clash) {
      return fail(409, `لديك طلب آخر في نفس الفترة (${clash.startDate} → ${clash.endDate})`, 'OVERLAP');
    }

    const request = await prisma.staffLeaveRequest.create({
      data: {
        userId: ctx.userId,
        department: ctx.department,
        kind: parsed.data.kind,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        reason: parsed.data.reason
      }
    });

    const targets = (await hrUserIds()).filter((id) => id !== ctx.userId);
    if (targets.length) {
      await notifyMany(targets, {
        kind: 'leave',
        title: 'طلب إجازة جديد',
        body: `${ctx.username}: ${parsed.data.startDate} → ${parsed.data.endDate}`,
        href: '/staff/hr'
      });
    }

    return ok({ request });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await staffApiContext();
    const body = await readJson(req);
    const action = (body as { action?: string }).action;

    // Cancel is the requester's own move and is not a decision.
    if (action === 'cancel') {
      const id = (body as { id?: string }).id ?? '';
      const existing = await prisma.staffLeaveRequest.findUnique({ where: { id } });
      if (!existing) return fail(404, 'الطلب غير موجود', 'NOT_FOUND');
      if (!canCancelLeave(ctx.userId, existing)) return fail(403, 'لا يمكن إلغاء هذا الطلب', 'FORBIDDEN');
      const request = await prisma.staffLeaveRequest.update({ where: { id }, data: { status: 'cancelled' } });
      return ok({ request });
    }

    if (!ctx.reviewer) return fail(403, 'لا تملك صلاحية مراجعة الإجازات', 'FORBIDDEN');
    const parsed = leaveDecisionSchema.safeParse(body);
    if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 'VALIDATION');

    const existing = await prisma.staffLeaveRequest.findUnique({ where: { id: parsed.data.id } });
    if (!existing) return fail(404, 'الطلب غير موجود', 'NOT_FOUND');
    if (!canDecideLeave(ctx.actor, ctx.userId, existing, ctx.reviewer)) {
      return fail(403, 'لا يمكنك البتّ في هذا الطلب', 'FORBIDDEN');
    }

    const request = await prisma.staffLeaveRequest.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.decision,
        decidedById: ctx.userId,
        decidedAt: new Date(),
        decisionNote: parsed.data.note || null
      }
    });

    await audit({
      actorId: ctx.userId,
      action: 'STAFF_UPDATE',
      targetType: 'staff_leave',
      targetId: request.id,
      metadata: {
        kind: 'leave_decision',
        decision: parsed.data.decision,
        userId: existing.userId,
        range: { startDate: existing.startDate, endDate: existing.endDate }
      }
    });

    await notifyStaff(existing.userId, {
      kind: 'leave',
      title: parsed.data.decision === 'approved' ? 'تمت الموافقة على إجازتك' : 'تم رفض طلب الإجازة',
      body: `${existing.startDate} → ${existing.endDate}${parsed.data.note ? ` · ${parsed.data.note}` : ''}`,
      href: '/staff/leave'
    });

    return ok({ request });
  } catch (e) {
    return handleError(e);
  }
}
