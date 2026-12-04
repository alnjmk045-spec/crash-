import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError } from '@/lib/http';
import { funnel, METRICS } from '@/lib/metrics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Anonymous daily counters: landing views, signup starts, signups, daily claims, returns. */
export async function GET(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'reports.read');
    const days = Math.min(Math.max(Number(new URL(req.url).searchParams.get('days') || 14), 1), 60);
    const rows = await funnel(days);
    return ok({ days, metrics: METRICS, rows });
  } catch (e) {
    return handleError(e);
  }
}
