import { prisma } from '@/lib/db';
import { parseRange, isRangeKey } from '@/lib/command/range';
import { datasetByKey, runReport, type DimensionKey } from '@/lib/command/reports';
import { notify } from '@/lib/notify';

/**
 * Scheduled reports.
 *
 * A scheduled report is a saved report-builder query — dataset, dimension and
 * window, all whitelisted in lib/command/reports — plus a cadence. The run is
 * stored with its row count, its total and the top rows, so an old run stays
 * readable after the underlying data has moved on.
 *
 * Delivery is deliberately modest: the person who created the report gets one
 * in-app notification with the headline number and a link to the runs page.
 * Nothing is emailed, because the platform has no verified staff mailbox
 * configuration to send from, and a report that silently fails to arrive is
 * worse than one you have to open.
 */
export const CADENCES = ['DAILY', 'WEEKLY', 'MONTHLY'] as const;
export type Cadence = (typeof CADENCES)[number];

export function isCadence(value: unknown): value is Cadence {
  return typeof value === 'string' && (CADENCES as readonly string[]).includes(value);
}

const CAIRO_HOUR = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Cairo',
  hour: '2-digit',
  hour12: false
});

function cairoHour(date: Date): number {
  return Number(CAIRO_HOUR.format(date));
}

/**
 * Next Cairo-local occurrence of `hourLocal`, then pushed out by the cadence.
 * Weekly is +7 days and monthly is +30 days on purpose: a calendar-month walk
 * would need a DST table, and "every 30 days" is what the label says.
 */
export function computeNextRun(cadence: Cadence, hourLocal: number, from: Date = new Date()): Date {
  const hour = Math.min(23, Math.max(0, Math.round(hourLocal)));
  let t = new Date(from.getTime());
  t.setUTCMinutes(0, 0, 0);
  // 30-minute steps for two days is enough to cross any single DST shift.
  for (let i = 0; i < 96; i++) {
    t = new Date(t.getTime() + 30 * 60_000);
    if (cairoHour(t) === hour) break;
  }
  if (cadence === 'WEEKLY') t = new Date(t.getTime() + 7 * 86_400_000);
  if (cadence === 'MONTHLY') t = new Date(t.getTime() + 30 * 86_400_000);
  return t;
}

export type ReportInput = {
  id: string;
  name: string;
  dataset: string;
  dimension: string;
  rangeKey: string;
  createdBy: string | null;
};

/** Run one scheduled report and record the result. Never throws. */
export async function runScheduledReport(report: ReportInput) {
  const startedAt = new Date();
  try {
    const ds = datasetByKey(report.dataset);
    if (!ds) throw new Error('DATASET_NOT_FOUND');
    const dimension = (ds.dimensions as string[]).includes(report.dimension)
      ? (report.dimension as DimensionKey)
      : ds.dimensions[0];
    const range = parseRange(isRangeKey(report.rangeKey) ? report.rangeKey : '24h', startedAt);
    const result = await runReport(ds.key, range, dimension);

    const total = result.rows.reduce((sum, row) => sum + Number(row.value ?? 0), 0);
    const records = result.rows.reduce((sum, row) => sum + Number(row.count ?? 0), 0);
    const top = result.rows.slice(0, 12);

    const run = await prisma.scheduledReportRun.create({
      data: {
        reportId: report.id,
        ranAt: startedAt,
        rowCount: records,
        total,
        summary: {
          dataset: ds.key,
          datasetLabel: ds.ar,
          dimension,
          dimensionLabel: result.columns[0]?.label ?? dimension,
          rangeKey: range.key,
          rangeLabel: range.label,
          valueLabel: ds.valueLabel,
          top
        }
      }
    });

    await prisma.scheduledReport.update({
      where: { id: report.id },
      data: { lastRunAt: startedAt, nextRunAt: computeNextRun('DAILY', 9, startedAt) }
    });

    if (report.createdBy) {
      await notify({
        userId: report.createdBy,
        type: 'SYSTEM',
        title: `تقرير مجدول: ${report.name}`,
        body: `${ds.ar} — ${range.label}: ${records} سجل، الإجمالي ${total} ${ds.valueLabel}`,
        link: '/admin/scheduled-reports'
      }).catch(() => null);
    }

    return { id: report.id, ok: true as const, runId: run.id, rowCount: records, total };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'FAILED';
    await prisma.scheduledReportRun
      .create({ data: { reportId: report.id, ranAt: startedAt, error: message } })
      .catch(() => null);
    return { id: report.id, ok: false as const, error: message };
  }
}

/**
 * Run every report whose nextRunAt has passed. Called from the AutoPilot cron
 * wake so scheduled reports need no cron entry of their own.
 */
export async function runDueScheduledReports(limit = 10) {
  const due = await prisma.scheduledReport.findMany({
    where: { enabled: true, OR: [{ nextRunAt: null }, { nextRunAt: { lte: new Date() } }] },
    orderBy: { nextRunAt: 'asc' },
    take: limit,
    select: { id: true, name: true, dataset: true, dimension: true, rangeKey: true, createdBy: true, cadence: true, hourLocal: true }
  });

  const results = [];
  for (const report of due) {
    const out = await runScheduledReport(report);
    // runScheduledReport stores lastRunAt/nextRunAt; correct the cadence here so
    // a weekly report is not rescheduled daily by the shared path.
    if (out.ok) {
      const cadence = isCadence(report.cadence) ? report.cadence : 'DAILY';
      await prisma.scheduledReport
        .update({
          where: { id: report.id },
          data: { nextRunAt: computeNextRun(cadence, report.hourLocal, new Date()) }
        })
        .catch(() => null);
    }
    results.push(out);
  }
  return results;
}
