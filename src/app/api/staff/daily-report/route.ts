import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { permissionsFor, DEPARTMENTS } from '@/lib/rbac';
import { cairoDateKey, isDateKey, dailyReportSchema, canReadAllDaily } from '@/lib/staff-daily';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AUTHOR_SELECT = {
  username: true,
  profile: { select: { displayName: true, avatarUrl: true } }
} as const;

/**
 * GET ?scope=mine (default) | all&date=YYYY-MM-DD&department=<dept>
 * Staff always see their own reports; oversight roles can list everyone's.
 */
export async function GET(req: Request) {
  try {
    const user = await requireStaff();
    const perms = await permissionsFor(user);
    const staff = await prisma.staffMember.findUnique({ where: { userId: user.id } });
    const isRoot = user.isRoot || user.role === 'ROOT_ADMIN';
    const url = new URL(req.url);
    const scope = url.searchParams.get('scope') ?? 'mine';

    if (scope === 'all') {
      if (!canReadAllDaily(perms, isRoot, staff?.department)) {
        return fail(403, 'لا تملك صلاحية عرض كل التقارير', 'FORBIDDEN');
      }
      const date = url.searchParams.get('date');
      const department = url.searchParams.get('department');
      const items = await prisma.staffReport.findMany({
        where: {
          ...(isDateKey(date) ? { dateKey: date } : {}),
          ...(department ? { department } : {})
        },
        orderBy: [{ dateKey: 'desc' }, { createdAt: 'desc' }],
        take: 200,
        include: { author: { select: AUTHOR_SELECT } }
      });
      return ok({
        items: items.map((r) => ({ ...r, departmentLabel: DEPARTMENTS[r.department]?.labelAr ?? r.department })),
        canReadAll: true
      });
    }

    const items = await prisma.staffReport.findMany({
      where: { authorId: user.id },
      orderBy: { dateKey: 'desc' },
      take: 30,
      include: { author: { select: AUTHOR_SELECT } }
    });
    return ok({ items, canReadAll: canReadAllDaily(perms, isRoot, staff?.department), today: cairoDateKey() });
  } catch (e) {
    return handleError(e);
  }
}

/** POST { summary, issues?, needs? } — upserts today's report for the caller. */
export async function POST(req: Request) {
  try {
    const user = await requireStaff();
    const staff = await prisma.staffMember.findUnique({ where: { userId: user.id } });
    const isRoot = user.isRoot || user.role === 'ROOT_ADMIN';
    if (!staff?.active && !isRoot) {
      return fail(403, 'هذه الميزة لحسابات الموظفين النشطة فقط', 'FORBIDDEN');
    }
    const body = dailyReportSchema.safeParse(await readJson(req));
    if (!body.success) {
      return fail(422, body.error.issues[0]?.message ?? 'بيانات غير صالحة', 'VALIDATION');
    }
    const dateKey = cairoDateKey();
    const department = staff?.department ?? 'administrator';
    const report = await prisma.staffReport.upsert({
      where: { authorId_dateKey: { authorId: user.id, dateKey } },
      create: { authorId: user.id, department, dateKey, ...body.data, issues: body.data.issues || null, needs: body.data.needs || null },
      update: { summary: body.data.summary, issues: body.data.issues || null, needs: body.data.needs || null }
    });
    return ok({ report });
  } catch (e) {
    return handleError(e);
  }
}
