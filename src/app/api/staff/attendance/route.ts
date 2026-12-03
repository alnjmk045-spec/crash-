import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, fail, handleError } from '@/lib/http';
import { permissionsFor, DEPARTMENTS } from '@/lib/rbac';
import { cairoDateKey, isDateKey, canReadAllDaily } from '@/lib/staff-daily';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET ?scope=mine (default) | roster&date=YYYY-MM-DD
 * mine: my last 14 days. roster: who checked in on a given day (oversight only).
 */
export async function GET(req: Request) {
  try {
    const user = await requireStaff();
    const perms = await permissionsFor(user);
    const staff = await prisma.staffMember.findUnique({ where: { userId: user.id } });
    const isRoot = user.isRoot || user.role === 'ROOT_ADMIN';
    const url = new URL(req.url);

    if (url.searchParams.get('scope') === 'roster') {
      if (!canReadAllDaily(perms, isRoot, staff?.department)) {
        return fail(403, 'لا تملك صلاحية عرض كشف الحضور', 'FORBIDDEN');
      }
      const date = url.searchParams.get('date');
      const rows = await prisma.staffAttendance.findMany({
        where: { dateKey: isDateKey(date) ? date : cairoDateKey() },
        orderBy: { checkInAt: 'asc' },
        take: 200,
        include: {
          user: { select: { username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
        }
      });
      const staffRows = await prisma.staffMember.findMany({
        where: { userId: { in: rows.map((r) => r.userId) } },
        select: { userId: true, department: true, title: true }
      });
      const staffMap = new Map(staffRows.map((s) => [s.userId, s]));
      const items = rows.map((r) => ({
        id: r.id,
        dateKey: r.dateKey,
        checkInAt: r.checkInAt,
        checkOutAt: r.checkOutAt,
        user: r.user,
        department: staffMap.get(r.userId)?.department ?? null,
        departmentLabel: DEPARTMENTS[staffMap.get(r.userId)?.department ?? '']?.labelAr ?? null,
        title: staffMap.get(r.userId)?.title ?? null
      }));
      return ok({ items, canReadAll: true });
    }

    const items = await prisma.staffAttendance.findMany({
      where: { userId: user.id },
      orderBy: { dateKey: 'desc' },
      take: 14
    });
    const today = await prisma.staffAttendance.findUnique({
      where: { userId_dateKey: { userId: user.id, dateKey: cairoDateKey() } }
    });
    return ok({ items, today, canReadAll: canReadAllDaily(perms, isRoot, staff?.department) });
  } catch (e) {
    return handleError(e);
  }
}

/** POST — check in if not yet today, otherwise check out. */
export async function POST() {
  try {
    const user = await requireStaff();
    const staff = await prisma.staffMember.findUnique({ where: { userId: user.id } });
    const isRoot = user.isRoot || user.role === 'ROOT_ADMIN';
    if (!staff?.active && !isRoot) {
      return fail(403, 'هذه الميزة لحسابات الموظفين النشطة فقط', 'FORBIDDEN');
    }
    const dateKey = cairoDateKey();
    const existing = await prisma.staffAttendance.findUnique({
      where: { userId_dateKey: { userId: user.id, dateKey } }
    });
    if (!existing) {
      const record = await prisma.staffAttendance.create({ data: { userId: user.id, dateKey } });
      return ok({ record, action: 'checked_in' });
    }
    if (!existing.checkOutAt) {
      const record = await prisma.staffAttendance.update({
        where: { id: existing.id },
        data: { checkOutAt: new Date() }
      });
      return ok({ record, action: 'checked_out' });
    }
    return ok({ record: existing, action: 'already_done' });
  } catch (e) {
    return handleError(e);
  }
}
