import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { fail, handleError } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { toCsv } from '@/lib/command/csv';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * CSV of a stored run — the exact rows captured when it ran, not a fresh
 * query. An export therefore always matches the notification it produced.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'audit.read');
    const { id } = await ctx.params;
    const runId = new URL(req.url).searchParams.get('run');

    const report = await prisma.scheduledReport.findUnique({ where: { id } });
    if (!report) return fail(404, 'التقرير غير موجود', 'NOT_FOUND');

    const run = await prisma.scheduledReportRun.findFirst({
      where: { reportId: id, ...(runId ? { id: runId } : {}), error: null },
      orderBy: { ranAt: 'desc' }
    });
    if (!run) return fail(404, 'لا يوجد تشغيل محفوظ لهذا التقرير', 'NO_RUN');

    const summary = (run.summary ?? {}) as {
      datasetLabel?: string;
      dimensionLabel?: string;
      rangeLabel?: string;
      valueLabel?: string;
      top?: { dim: string; count: number; value: number }[];
    };
    const top = summary.top ?? [];

    const body = `\uFEFF${report.name}\r\n${summary.datasetLabel ?? report.dataset} — ${summary.rangeLabel ?? report.rangeKey}\r\nتم التشغيل: ${run.ranAt.toISOString()}\r\nالسجلات: ${run.rowCount} — الإجمالي: ${run.total}\r\n\r\n${toCsv(
      [
        { key: 'dim', label: summary.dimensionLabel ?? report.dimension },
        { key: 'count', label: 'عدد السجلات' },
        { key: 'value', label: summary.valueLabel ?? 'القيمة' }
      ],
      top
    ).replace('\uFEFF', '')}`;

    return new Response(body, {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="report-${report.id}-${run.id}.csv"`
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
