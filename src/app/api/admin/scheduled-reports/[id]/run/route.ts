import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, ApiError, clientIp } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { runScheduledReport } from '@/lib/scheduled-reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Run one scheduled report now. Same code path the cron uses. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');
    const { id } = await ctx.params;

    const report = await prisma.scheduledReport.findUnique({ where: { id } });
    if (!report) throw new ApiError(404, 'التقرير غير موجود', 'NOT_FOUND');

    const result = await runScheduledReport(report);

    await audit({
      actorId: actor.id,
      action: 'SCHEDULED_REPORT_RUN',
      targetType: 'ScheduledReport',
      targetId: report.id,
      metadata: { ok: result.ok, rowCount: result.ok ? result.rowCount : null },
      ip: clientIp(req)
    });

    return ok({ result });
  } catch (e) {
    return handleError(e);
  }
}
