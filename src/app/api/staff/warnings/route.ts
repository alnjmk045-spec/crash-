import { prisma } from '@/lib/db';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { staffApiContext } from '@/lib/staff/api';
import { warningSchema, canIssueWarning } from '@/lib/staff/hr';
import { notifyStaff } from '@/lib/staff/notify';
import { audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET ?scope=mine (default) | department | person&userId=
 * POST { userId, severity, reason } — reviewers only, never about yourself
 *
 * A warning never changes permissions or access. It is a record both sides can
 * read: the person sees it on their own profile, HR sees the same row.
 */
export async function GET(req: Request) {
  try {
    const ctx = await staffApiContext();
    const url = new URL(req.url);
    const scope = url.searchParams.get('scope') ?? 'mine';

    if (scope === 'department' || scope === 'person') {
      const userId = url.searchParams.get('userId');
      if (!ctx.reviewer && !ctx.overseer) return fail(403, 'لا تملك صلاحية عرض الإنذارات', 'FORBIDDEN');
      const where =
        scope === 'department'
          ? { department: ctx.department ?? '__none__' }
          : { userId: userId ?? '__none__' };
      const items = await prisma.staffWarning.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          user: { select: { username: true, profile: { select: { displayName: true } } } },
          issuedBy: { select: { username: true } }
        }
      });
      return ok({ items });
    }

    const items = await prisma.staffWarning.findMany({
      where: { userId: ctx.userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { issuedBy: { select: { username: true } } }
    });
    return ok({ items, canIssue: ctx.reviewer });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await staffApiContext();
    if (!ctx.reviewer) return fail(403, 'لا تملك صلاحية إصدار إنذار', 'FORBIDDEN');

    const parsed = warningSchema.safeParse(await readJson(req));
    if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 'VALIDATION');

    const target = await prisma.staffMember.findUnique({
      where: { userId: parsed.data.userId },
      select: { department: true, active: true }
    });
    if (!target) return fail(404, 'الموظف غير موجود', 'NOT_FOUND');
    if (!canIssueWarning(ctx.actor, ctx.userId, parsed.data.userId, ctx.reviewer)) {
      return fail(403, 'لا يمكنك إصدار إنذار لنفسك', 'FORBIDDEN');
    }

    const warning = await prisma.staffWarning.create({
      data: {
        userId: parsed.data.userId,
        department: target.department,
        issuedById: ctx.userId,
        severity: parsed.data.severity,
        reason: parsed.data.reason
      }
    });

    await audit({
      actorId: ctx.userId,
      action: 'STAFF_UPDATE',
      targetType: 'staff_warning',
      targetId: warning.id,
      metadata: { kind: 'warning_issue', userId: parsed.data.userId, severity: parsed.data.severity, department: target.department }
    });

    await notifyStaff(parsed.data.userId, {
      kind: 'warning',
      title: parsed.data.severity === 'final' ? 'إنذار أخير' : parsed.data.severity === 'notice' ? 'تنبيه' : 'إنذار',
      body: parsed.data.reason.slice(0, 200),
      href: '/staff/me'
    });

    return ok({ warning });
  } catch (e) {
    return handleError(e);
  }
}
