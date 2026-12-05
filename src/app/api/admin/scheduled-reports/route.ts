import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, ApiError, clientIp } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { DATASETS, datasetByKey } from '@/lib/command/reports';
import { isRangeKey } from '@/lib/command/range';
import { CADENCES, computeNextRun, isCadence } from '@/lib/scheduled-reports';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  name: z.string().min(2).max(80),
  dataset: z.string().min(1).max(40),
  dimension: z.string().min(1).max(20),
  rangeKey: z.string().min(1).max(10).default('24h'),
  cadence: z.enum(CADENCES).default('DAILY'),
  hourLocal: z.number().int().min(0).max(23).default(9),
  enabled: z.boolean().default(true)
});

const patchSchema = createSchema.partial().extend({ id: z.string().min(1) });

function assertDataset(dataset: string, dimension: string, rangeKey: string) {
  const ds = datasetByKey(dataset);
  if (!ds) throw new ApiError(422, 'مجموعة بيانات غير معروفة', 'DATASET_NOT_FOUND');
  if (!(ds.dimensions as string[]).includes(dimension)) {
    throw new ApiError(422, `البُعد ${dimension} غير متاح لهذه المجموعة`, 'DIMENSION_NOT_ALLOWED');
  }
  if (!isRangeKey(rangeKey)) throw new ApiError(422, 'نافذة زمنية غير معروفة', 'RANGE_NOT_ALLOWED');
}

/** Every scheduled report with its five most recent runs. */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'audit.read');

    const reports = await prisma.scheduledReport.findMany({
      orderBy: { createdAt: 'desc' },
      include: { runs: { orderBy: { ranAt: 'desc' }, take: 5 } }
    });

    return ok({
      reports,
      datasets: DATASETS.map((d) => ({
        key: d.key,
        ar: d.ar,
        dimensions: d.dimensions,
        valueLabel: d.valueLabel
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');

    const body = createSchema.parse(await readJson(req));
    assertDataset(body.dataset, body.dimension, body.rangeKey);

    const report = await prisma.scheduledReport.create({
      data: {
        ...body,
        createdBy: actor.id,
        nextRunAt: body.enabled ? computeNextRun(body.cadence, body.hourLocal) : null
      }
    });

    await audit({
      actorId: actor.id,
      action: 'SCHEDULED_REPORT_CREATE',
      targetType: 'ScheduledReport',
      targetId: report.id,
      metadata: { name: report.name, dataset: report.dataset, cadence: report.cadence, hourLocal: report.hourLocal },
      ip: clientIp(req)
    });

    return ok({ report }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');

    const { id, ...patch } = patchSchema.parse(await readJson(req));
    const existing = await prisma.scheduledReport.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'التقرير غير موجود', 'NOT_FOUND');

    const dataset = patch.dataset ?? existing.dataset;
    const dimension = patch.dimension ?? existing.dimension;
    const rangeKey = patch.rangeKey ?? existing.rangeKey;
    assertDataset(dataset, dimension, rangeKey);

    const cadence = patch.cadence ?? (isCadence(existing.cadence) ? existing.cadence : 'DAILY');
    const hourLocal = patch.hourLocal ?? existing.hourLocal;
    const enabled = patch.enabled ?? existing.enabled;

    const report = await prisma.scheduledReport.update({
      where: { id },
      data: {
        ...patch,
        nextRunAt: enabled ? computeNextRun(cadence, hourLocal) : null
      }
    });

    await audit({
      actorId: actor.id,
      action: 'SCHEDULED_REPORT_UPDATE',
      targetType: 'ScheduledReport',
      targetId: report.id,
      metadata: { patch },
      ip: clientIp(req)
    });

    return ok({ report });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');

    const id = new URL(req.url).searchParams.get('id');
    if (!id) throw new ApiError(422, 'معرّف التقرير مطلوب', 'MISSING_ID');

    await prisma.scheduledReport.delete({ where: { id } }).catch(() => {
      throw new ApiError(404, 'التقرير غير موجود', 'NOT_FOUND');
    });

    await audit({
      actorId: actor.id,
      action: 'SCHEDULED_REPORT_DELETE',
      targetType: 'ScheduledReport',
      targetId: id,
      ip: clientIp(req)
    });

    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}
