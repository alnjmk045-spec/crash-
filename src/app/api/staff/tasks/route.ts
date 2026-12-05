import { prisma } from '@/lib/db';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { staffApiContext } from '@/lib/staff/api';
import { taskSchema, taskUpdateSchema, canMoveTask, canAssignTask } from '@/lib/staff/hr';
import { canViewDepartmentBoard } from '@/lib/staff/registry';
import { notifyStaff } from '@/lib/staff/notify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET ?scope=mine (default) | department
 * POST { title, description?, assigneeId, priority?, dueDate? }
 * PATCH { id, status }
 *
 * Staff tasks are internal work items with no points attached. A task can only
 * be created for someone in a department the creator can open, and only the
 * assignee moves their own task; a manager may close a stale one.
 */
export async function GET(req: Request) {
  try {
    const ctx = await staffApiContext();
    const url = new URL(req.url);
    const scope = url.searchParams.get('scope') ?? 'mine';

    if (scope === 'department') {
      const department = ctx.department;
      if (!department || !canViewDepartmentBoard(ctx.actor, department)) {
        return fail(403, 'لا تملك صلاحية عرض مهام هذا القسم', 'FORBIDDEN');
      }
      const items = await prisma.staffTask.findMany({
        where: { department },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        take: 200,
        include: {
          assignee: { select: { username: true, profile: { select: { displayName: true } } } },
          createdBy: { select: { username: true } }
        }
      });
      return ok({ items, canAssign: canAssignTask(ctx.actor, department, true), manager: ctx.manager });
    }

    const items = await prisma.staffTask.findMany({
      where: { assigneeId: ctx.userId },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 200,
      include: { createdBy: { select: { username: true } } }
    });
    return ok({ items, canAssign: Boolean(ctx.department), manager: ctx.manager });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await staffApiContext();
    const parsed = taskSchema.safeParse(await readJson(req));
    if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 'VALIDATION');

    const assignee = await prisma.staffMember.findUnique({
      where: { userId: parsed.data.assigneeId },
      select: { department: true, active: true }
    });
    if (!assignee || !assignee.active) return fail(404, 'الموظف غير موجود أو غير نشط', 'NOT_FOUND');

    const boardAccess = canViewDepartmentBoard(ctx.actor, assignee.department);
    if (!canAssignTask(ctx.actor, assignee.department, boardAccess)) {
      return fail(403, 'لا تملك صلاحية إسناد مهام لهذا القسم', 'FORBIDDEN');
    }

    const task = await prisma.staffTask.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description || null,
        department: assignee.department,
        assigneeId: parsed.data.assigneeId,
        createdById: ctx.userId,
        priority: parsed.data.priority,
        dueDate: parsed.data.dueDate || null
      }
    });

    await notifyStaff(parsed.data.assigneeId, {
      kind: 'task',
      title: 'مهمة جديدة',
      body: parsed.data.title,
      href: '/staff/tasks'
    });

    return ok({ task });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await staffApiContext();
    const parsed = taskUpdateSchema.safeParse(await readJson(req));
    if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 'VALIDATION');

    const existing = await prisma.staffTask.findUnique({ where: { id: parsed.data.id } });
    if (!existing) return fail(404, 'المهمة غير موجودة', 'NOT_FOUND');
    if (!canMoveTask(ctx.userId, existing, ctx.manager || ctx.reviewer)) {
      return fail(403, 'هذه المهمة ليست لك', 'FORBIDDEN');
    }

    const task = await prisma.staffTask.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        completedAt: parsed.data.status === 'done' ? new Date() : null
      }
    });

    if (parsed.data.status === 'done' && existing.createdById !== ctx.userId) {
      await notifyStaff(existing.createdById, {
        kind: 'task',
        title: 'أُنجزت مهمة',
        body: existing.title,
        href: '/staff/tasks'
      });
    }

    return ok({ task });
  } catch (e) {
    return handleError(e);
  }
}
