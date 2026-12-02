import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DAYS = 14;

type DayRow = { d: Date; n: bigint | number };

function fill(rows: DayRow[]): { day: string; value: number }[] {
  const map = new Map(rows.map((r) => [new Date(r.d).toISOString().slice(0, 10), Number(r.n)]));
  const out: { day: string; value: number }[] = [];
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  for (let i = DAYS - 1; i >= 0; i--) {
    const day = new Date(today.getTime() - i * 86400000).toISOString().slice(0, 10);
    out.push({ day, value: map.get(day) ?? 0 });
  }
  return out;
}

/** Read-only 14-day series for the dashboard charts (UTC days, real data). */
export async function GET() {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'users.read');
    const since = new Date(Date.now() - DAYS * 86400000);
    const [signups, views, tickets] = await Promise.all([
      prisma.$queryRaw<DayRow[]>`SELECT date_trunc('day', "createdAt") AS d, count(*) AS n FROM "User" WHERE "createdAt" >= ${since} GROUP BY 1`,
      prisma.$queryRaw<DayRow[]>`SELECT date_trunc('day', "createdAt") AS d, count(*) AS n FROM "ViewEvent" WHERE "qualified" = true AND "createdAt" >= ${since} GROUP BY 1`,
      prisma.$queryRaw<DayRow[]>`SELECT date_trunc('day', "createdAt") AS d, count(*) AS n FROM "SupportTicket" WHERE "createdAt" >= ${since} GROUP BY 1`
    ]);
    return ok({ signups: fill(signups), views: fill(views), tickets: fill(tickets) });
  } catch (e) {
    return handleError(e);
  }
}
