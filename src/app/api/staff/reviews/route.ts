import { prisma } from '@/lib/db';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { staffApiContext } from '@/lib/staff/api';
import { reviewSchema, reviewActionSchema, overallFromScores, canReviewPerson, reviewVisibleTo } from '@/lib/staff/hr';
import { notifyStaff } from '@/lib/staff/notify';
import { audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET ?scope=mine (default) | person&userId= | all
 *   mine — reviews about me that are shared or acknowledged
 * POST { userId, periodStart, periodEnd, scores… } — create or update a draft
 * PATCH { id, action: share | acknowledge }
 *
 * A draft is the reviewer's private working copy. Sharing is what makes it
 * visible to the person; acknowledging is the person's own act and cannot be
 * done for them.
 */
export async function GET(req: Request) {
  try {
    const ctx = await staffApiContext();
    const url = new URL(req.url);
    const scope = url.searchParams.get('scope') ?? 'mine';

    if (scope === 'all') {
      if (!ctx.reviewer) return fail(403, 'لا تملك صلاحية عرض المراجعات', 'FORBIDDEN');
      const items = await prisma.staffReview.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          user: { select: { username: true, profile: { select: { displayName: true } } } },
          reviewer: { select: { username: true } }
        }
      });
      return ok({ items });
    }

    if (scope === 'person') {
      const userId = url.searchParams.get('userId') ?? '';
      const items = await prisma.staffReview.findMany({
        where: { userId },
        orderBy: { periodStart: 'desc' },
        take: 50
      });
      if (userId !== ctx.userId && !ctx.reviewer && !ctx.overseer) {
        return fail(403, 'لا تملك صلاحية عرض مراجعات هذا الموظف', 'FORBIDDEN');
      }
      const visible = items.filter((r) => reviewVisibleTo(ctx.userId, r, ctx.reviewer || ctx.overseer));
      return ok({ items: visible });
    }

    const items = await prisma.staffReview.findMany({
      where: { userId: ctx.userId, status: { in: ['shared', 'acknowledged'] } },
      orderBy: { periodStart: 'desc' },
      take: 50,
      include: { reviewer: { select: { username: true } } }
    });
    return ok({ items, canReview: ctx.reviewer });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await staffApiContext();
    if (!ctx.reviewer) return fail(403, 'لا تملك صلاحية كتابة مراجعة', 'FORBIDDEN');

    const parsed = reviewSchema.safeParse(await readJson(req));
    if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 'VALIDATION');
    if (!canReviewPerson(ctx.actor, ctx.userId, parsed.data.userId, ctx.reviewer)) {
      return fail(403, 'لا يمكنك مراجعة نفسك', 'FORBIDDEN');
    }
    if (parsed.data.periodEnd < parsed.data.periodStart) return fail(422, 'نهاية الفترة قبل بدايتها', 'VALIDATION');

    const overall = overallFromScores(parsed.data);
    const review = await prisma.staffReview.upsert({
      where: {
        userId_periodStart_periodEnd: {
          userId: parsed.data.userId,
          periodStart: parsed.data.periodStart,
          periodEnd: parsed.data.periodEnd
        }
      },
      create: {
        userId: parsed.data.userId,
        reviewerId: ctx.userId,
        periodStart: parsed.data.periodStart,
        periodEnd: parsed.data.periodEnd,
        quality: parsed.data.quality ?? null,
        punctuality: parsed.data.punctuality ?? null,
        teamwork: parsed.data.teamwork ?? null,
        initiative: parsed.data.initiative ?? null,
        overall,
        strengths: parsed.data.strengths || null,
        improvements: parsed.data.improvements || null,
        goals: parsed.data.goals || null
      },
      update: {
        quality: parsed.data.quality ?? null,
        punctuality: parsed.data.punctuality ?? null,
        teamwork: parsed.data.teamwork ?? null,
        initiative: parsed.data.initiative ?? null,
        overall,
        strengths: parsed.data.strengths || null,
        improvements: parsed.data.improvements || null,
        goals: parsed.data.goals || null
      }
    });

    return ok({ review });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await staffApiContext();
    const parsed = reviewActionSchema.safeParse(await readJson(req));
    if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 'VALIDATION');

    const existing = await prisma.staffReview.findUnique({ where: { id: parsed.data.id } });
    if (!existing) return fail(404, 'المراجعة غير موجودة', 'NOT_FOUND');

    if (parsed.data.action === 'share') {
      if (existing.reviewerId !== ctx.userId && !ctx.reviewer) return fail(403, 'غير مصرح', 'FORBIDDEN');
      const review = await prisma.staffReview.update({
        where: { id: existing.id },
        data: { status: 'shared', sharedAt: new Date() }
      });
      await audit({
        actorId: ctx.userId,
        action: 'STAFF_UPDATE',
        targetType: 'staff_review',
        targetId: review.id,
        metadata: { kind: 'review_share', userId: existing.userId, period: { from: existing.periodStart, to: existing.periodEnd } }
      });

      await notifyStaff(existing.userId, {
        kind: 'review',
        title: 'مراجعة أداء جديدة',
        body: `${existing.periodStart} → ${existing.periodEnd}`,
        href: `/staff/people/${existing.userId}`
      });
      return ok({ review });
    }

    // acknowledge — only the person the review is about
    if (existing.userId !== ctx.userId) return fail(403, 'الاطلاع من حق صاحب المراجعة فقط', 'FORBIDDEN');
    if (existing.status === 'draft') return fail(409, 'المراجعة لم تُشارك بعد', 'STATE');
    const review = await prisma.staffReview.update({
      where: { id: existing.id },
      data: { status: 'acknowledged', acknowledgedAt: new Date() }
    });
    return ok({ review });
  } catch (e) {
    return handleError(e);
  }
}
