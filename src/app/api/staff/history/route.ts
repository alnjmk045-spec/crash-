import { prisma } from '@/lib/db';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { staffApiContext } from '@/lib/staff/api';
import { isStaffDepartment } from '@/lib/staff/registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET ?userId= — someone's work history. Self, reviewers and oversight only.
 * POST { userId, department, title, startedOn, note? } — a manual line, for the
 *      cases a promotion does not cover (a first title, a transfer, a correction).
 */
export async function GET(req: Request) {
  try {
    const ctx = await staffApiContext();
    const url = new URL(req.url);
    const userId = url.searchParams.get('userId') || ctx.userId;

    if (userId !== ctx.userId && !ctx.reviewer && !ctx.overseer) {
      return fail(403, 'لا تملك صلاحية عرض سجل هذا الموظف', 'FORBIDDEN');
    }

    const items = await prisma.staffWorkHistory.findMany({
      where: { userId },
      orderBy: { startedOn: 'desc' },
      take: 100
    });
    return ok({ items, canWrite: ctx.reviewer });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await staffApiContext();
    if (!ctx.reviewer) return fail(403, 'لا تملك صلاحية تعديل سجل العمل', 'FORBIDDEN');

    const body = (await readJson(req)) as {
      userId?: string;
      department?: string;
      title?: string;
      startedOn?: string;
      note?: string;
    };
    if (!body.userId || !body.department || !body.title || !body.startedOn) {
      return fail(422, 'بيانات ناقصة', 'VALIDATION');
    }
    if (!isStaffDepartment(body.department)) return fail(422, 'قسم غير معروف', 'VALIDATION');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.startedOn)) return fail(422, 'تاريخ غير صالح', 'VALIDATION');

    const target = await prisma.staffMember.findUnique({ where: { userId: body.userId }, select: { id: true } });
    if (!target) return fail(404, 'الموظف غير موجود', 'NOT_FOUND');

    // A new open line closes the previous open one, so "current" is unambiguous.
    const entry = await prisma.$transaction(async (tx) => {
      const open = await tx.staffWorkHistory.findFirst({
        where: { userId: body.userId!, endedOn: null },
        orderBy: { startedOn: 'desc' }
      });
      if (open) {
        await tx.staffWorkHistory.update({ where: { id: open.id }, data: { endedOn: body.startedOn! } });
      }
      return tx.staffWorkHistory.create({
        data: {
          userId: body.userId!,
          department: body.department!,
          title: body.title!.slice(0, 120),
          startedOn: body.startedOn!,
          note: body.note?.slice(0, 400) || null,
          createdById: ctx.userId
        }
      });
    });

    return ok({ entry });
  } catch (e) {
    return handleError(e);
  }
}
