import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ApiError, clientIp, handleError, ok, readJson } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { METRICS, countMetric, type MetricKey } from '@/lib/experiments';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** How many exposed users one variant may read before the readout says "too large". */
const READOUT_CAP = 3000;

export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const url = new URL(req.url);
    const key = url.searchParams.get('key');
    const experiments = await prisma.experiment.findMany({ orderBy: { createdAt: 'desc' }, take: 60 });
    const perms = await permissionsFor(actor);

    let readout: unknown = null;
    if (key) {
      const exp = experiments.find((e) => e.key === key);
      if (!exp) throw new ApiError(404, 'التجربة غير موجودة', 'NOT_FOUND');
      const from = exp.startsAt ?? exp.createdAt;
      const to = exp.endsAt ?? new Date();
      const grouped = await prisma.experimentExposure.groupBy({ by: ['variant'], where: { experimentId: exp.id }, _count: { _all: true } });

      const variants = [];
      let tooLarge = false;
      for (const variant of exp.variants) {
        const exposed = grouped.find((g) => g.variant === variant)?._count._all ?? 0;
        if (exposed > READOUT_CAP) {
          tooLarge = true;
          variants.push({ variant, exposed, metric: null, rate: null });
          continue;
        }
        const users = await prisma.experimentExposure.findMany({
          where: { experimentId: exp.id, variant },
          select: { userId: true },
          take: READOUT_CAP + 1
        });
        const ids = users.map((u) => u.userId);
        const metric = await countMetric(exp.metric as MetricKey, ids, from, to);
        variants.push({ variant, exposed, metric, rate: exposed ? metric / exposed : null });
      }

      readout = {
        key: exp.key,
        name: exp.name,
        metric: exp.metric,
        metricLabel: METRICS[exp.metric as MetricKey] ?? exp.metric,
        from: from.toISOString(),
        to: to.toISOString(),
        variants,
        tooLarge,
        caveat: 'ده عدّ مباشر للحدث بين المستخدمين اللي اتعرّضوا لكل نسخة. مش اختبار دلالة إحصائية، والفرق الصغير مش دليل.'
      };
    }

    return ok({
      canManage: hasPermission({ ...actor, permissions: perms }, 'settings.write'),
      metrics: Object.entries(METRICS).map(([k, label]) => ({ key: k, label })),
      experiments: experiments.map((e) => ({
        id: e.id,
        key: e.key,
        name: e.name,
        hypothesis: e.hypothesis,
        status: e.status,
        variants: e.variants,
        split: e.split,
        metric: e.metric,
        startsAt: e.startsAt ? e.startsAt.toISOString() : null,
        endsAt: e.endsAt ? e.endsAt.toISOString() : null,
        exposures: 0
      })),
      exposureCounts: Object.fromEntries(
        await Promise.all(
          experiments.map(async (e) => [e.key, await prisma.experimentExposure.count({ where: { experimentId: e.id } })] as const)
        )
      ),
      readout
    });
  } catch (e) {
    return handleError(e);
  }
}

const createSchema = z.object({
  key: z.string().min(3).max(40).regex(/^[a-z0-9_.-]+$/),
  name: z.string().min(3).max(80),
  hypothesis: z.string().min(5).max(400),
  variants: z.array(z.string().min(1).max(20)).min(2).max(4),
  split: z.array(z.number().int().min(0).max(100)).min(2).max(4),
  metric: z.enum(Object.keys(METRICS) as [MetricKey, ...MetricKey[]])
});

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');
    const body = await readJson<Record<string, unknown>>(req);
    const ip = clientIp(req);
    const action = z.enum(['create', 'status']).parse(body.action ?? 'create');

    if (action === 'status') {
      const key = z.string().min(1).parse(body.key);
      const status = z.enum(['DRAFT', 'RUNNING', 'STOPPED']).parse(body.status);
      const experiment = await prisma.experiment.update({
        where: { key },
        data: { status, startsAt: status === 'RUNNING' ? new Date() : undefined, endsAt: status === 'STOPPED' ? new Date() : undefined }
      });
      await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'experiment', targetId: experiment.id, metadata: { status }, ip });
      return ok({ updated: true, key, status });
    }

    const input = createSchema.parse(body);
    if (input.variants.length !== input.split.length) throw new ApiError(422, 'عدد النسخ لازم يطابق عدد النسب', 'BAD_SPLIT');
    if (input.split.reduce((a, b) => a + b, 0) !== 100) throw new ApiError(422, 'مجموع النسب لازم يكون 100', 'BAD_SPLIT');

    const created = await prisma.experiment.create({
      data: {
        key: input.key,
        name: input.name,
        hypothesis: input.hypothesis,
        variants: input.variants,
        split: input.split,
        metric: input.metric,
        createdBy: actor.id
      }
    });
    await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'experiment', targetId: created.id, metadata: { created: true }, ip });
    return ok({ created: { id: created.id, key: created.key } });
  } catch (e) {
    return handleError(e);
  }
}
