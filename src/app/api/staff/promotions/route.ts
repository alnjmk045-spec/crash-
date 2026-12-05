import { prisma } from '@/lib/db';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { staffApiContext } from '@/lib/staff/api';
import { promotionSchema, promotionActionSchema, canApplyPromotion } from '@/lib/staff/hr';
import { isStaffDepartment } from '@/lib/staff/registry';
import { notifyStaff } from '@/lib/staff/notify';
import { cairoDateKey } from '@/lib/staff-daily';
import { audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET ?scope=mine (default) | all (reviewers)
 * POST { userId, toTitle, toDepartment, effectiveDate, note } — reviewers propose
 * PATCH { id, action: approve | apply | cancel }
 *
 * Approving records intent. Applying is the only step that changes a
 * StaffMember row, and it does three things in one transaction: updates the
 * person, closes their open work-history line and opens the new one.
 */
export async function GET(req: Request) {
  try {
    const ctx = await staffApiContext();
    const url = new URL(req.url);
    const scope = url.searchParams.get('scope') ?? 'mine';

    if (scope === 'all') {
      if (!ctx.reviewer) return fail(403, 'لا تملك صلاحية عرض الترقيات', 'FORBIDDEN');
      const items = await prisma.staffPromotion.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
      });
      return ok({ items });
    }

    const items = await prisma.staffPromotion.findMany({
      where: { userId: ctx.userId },
      orderBy: { createdAt: 'desc' },
      take: 50
    });
    return ok({ items, canReview: ctx.reviewer, canApply: canApplyPromotion(ctx.actor, ctx.manager) });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await staffApiContext();
    if (!ctx.reviewer) return fail(403, 'لا تملك صلاحية اقتراح ترقية', 'FORBIDDEN');

    const parsed = promotionSchema.safeParse(await readJson(req));
    if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 'VALIDATION');
    if (!isStaffDepartment(parsed.data.toDepartment)) return fail(422, 'قسم غير معروف', 'VALIDATION');

    const target = await prisma.staffMember.findUnique({
      where: { userId: parsed.data.userId },
      select: { department: true, title: true }
    });
    if (!target) return fail(404, 'الموظف غير موجود', 'NOT_FOUND');
    if (parsed.data.userId === ctx.userId) return fail(403, 'لا يمكنك اقتراح ترقية لنفسك', 'FORBIDDEN');

    const promotion = await prisma.staffPromotion.create({
      data: {
        userId: parsed.data.userId,
        fromTitle: target.title,
        toTitle: parsed.data.toTitle,
        fromDepartment: target.department,
        toDepartment: parsed.data.toDepartment,
        effectiveDate: parsed.data.effectiveDate,
        note: parsed.data.note || null
      }
    });

    await notifyStaff(parsed.data.userId, {
      kind: 'system',
      title: 'اقتراح ترقية',
      body: `${target.title} → ${parsed.data.toTitle}`,
      href: `/staff/people/${parsed.data.userId}`
    });

    return ok({ promotion });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await staffApiContext();
    const parsed = promotionActionSchema.safeParse(await readJson(req));
    if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 'VALIDATION');

    const existing = await prisma.staffPromotion.findUnique({ where: { id: parsed.data.id } });
    if (!existing) return fail(404, 'الترقية غير موجودة', 'NOT_FOUND');

    if (parsed.data.action === 'cancel') {
      if (!ctx.reviewer && existing.userId !== ctx.userId) return fail(403, 'غير مصرح', 'FORBIDDEN');
      const promotion = await prisma.staffPromotion.update({ where: { id: existing.id }, data: { status: 'cancelled' } });
      return ok({ promotion });
    }

    if (!ctx.reviewer) return fail(403, 'لا تملك صلاحية مراجعة الترقيات', 'FORBIDDEN');

    if (parsed.data.action === 'approve') {
      if (existing.status !== 'proposed') return fail(409, 'الترقية ليست قيد المراجعة', 'STATE');
      const promotion = await prisma.staffPromotion.update({
        where: { id: existing.id },
        data: { status: 'approved', approvedById: ctx.userId, approvedAt: new Date() }
      });
      return ok({ promotion });
    }

    // apply
    if (!canApplyPromotion(ctx.actor, ctx.manager)) return fail(403, 'تحتاج صلاحية إدارة الموظفين لتطبيق الترقية', 'FORBIDDEN');
    if (existing.status !== 'approved') return fail(409, 'لا بد من اعتماد الترقية قبل تطبيقها', 'STATE');

    const today = cairoDateKey();
    const applied = await prisma.$transaction(async (tx) => {
      const open = await tx.staffWorkHistory.findFirst({
        where: { userId: existing.userId, endedOn: null },
        orderBy: { startedOn: 'desc' }
      });
      if (open) {
        await tx.staffWorkHistory.update({ where: { id: open.id }, data: { endedOn: existing.effectiveDate } });
      }
      await tx.staffWorkHistory.create({
        data: {
          userId: existing.userId,
          department: existing.toDepartment,
          title: existing.toTitle,
          startedOn: existing.effectiveDate,
          note: `ترقية من ${existing.fromTitle}`
        }
      });
      await tx.staffMember.update({
        where: { userId: existing.userId },
        data: { department: existing.toDepartment, title: existing.toTitle }
      });
      return tx.staffPromotion.update({
        where: { id: existing.id },
        data: { status: 'applied', appliedAt: new Date(today) }
      });
    });

    await audit({
      actorId: ctx.userId,
      action: 'STAFF_UPDATE',
      targetType: 'staff_promotion',
      targetId: existing.id,
      metadata: {
        kind: 'promotion_apply',
        userId: existing.userId,
        from: { department: existing.fromDepartment, title: existing.fromTitle },
        to: { department: existing.toDepartment, title: existing.toTitle },
        effectiveDate: existing.effectiveDate
      }
    });

    await notifyStaff(existing.userId, {
      kind: 'system',
      title: 'تم تطبيق الترقية',
      body: `${existing.toTitle} — ${existing.toDepartment}`,
      href: `/staff/people/${existing.userId}`
    });

    return ok({ promotion: applied });
  } catch (e) {
    return handleError(e);
  }
}
