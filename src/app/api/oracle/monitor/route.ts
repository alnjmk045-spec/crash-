import { ok, handleError } from '@/lib/http';
import { hasPermission } from '@/lib/rbac';
import { ApiError } from '@/lib/http';
import { oracleActor } from '@/lib/oracle/guard';
import { collectMonitor } from '@/lib/oracle/monitor';
import { oracleStatus } from '@/lib/oracle/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The assistant's own performance board. Supervisor and above. */
export async function GET(req: Request) {
  try {
    const actor = await oracleActor();
    const principal = { ...actor.user, permissions: actor.permissions };
    if (!hasPermission(principal, 'supervisor.read') && !hasPermission(principal, 'staff.daily.read') && !actor.user.isRoot) {
      throw new ApiError(403, 'لوحة متابعة المساعد للمشرفين والإدارة', 'ORACLE_MONITOR_FORBIDDEN');
    }
    const url = new URL(req.url);
    const days = Number(url.searchParams.get('days') || 14);
    const monitor = await collectMonitor(Number.isFinite(days) ? Math.min(Math.max(days, 1), 90) : 14);
    return ok({ monitor, status: await oracleStatus() });
  } catch (e) {
    return handleError(e);
  }
}
