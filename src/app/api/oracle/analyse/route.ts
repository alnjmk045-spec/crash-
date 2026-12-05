import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ok, handleError, readJson } from '@/lib/http';
import { hasPermission, requirePermission } from '@/lib/rbac';
import { oracleActor, requireOracleStaff } from '@/lib/oracle/guard';
import {
  analyseReports,
  analysePerformance,
  analyseTechnical,
  planTasks,
  narrate,
  recordAnalysis
} from '@/lib/oracle/analyse';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const schema = z.object({
  kind: z.enum(['reports', 'performance', 'technical', 'tasks']),
  days: z.number().int().min(1).max(90).optional(),
  /** Ask the model for a written paragraph over the numbers. Never required. */
  narrate: z.boolean().optional()
});

/**
 * Run one analysis and, when asked, a written paragraph over the numbers that
 * were already computed. The model never does the counting.
 */
export async function POST(req: Request) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor);
    const body = schema.parse(await readJson(req));
    const principal = { ...actor.user, permissions: actor.permissions };

    if (body.kind === 'reports') {
      await requirePermission(actor.user, 'reports.read');
      const data = await analyseReports(body.days ?? 14);
      const narration = body.narrate
        ? await narrate('حلّل البلاغات دي واذكر أهم خطر وأهم خطوة تالية.', data)
        : { text: null, model: '' };
      await recordAnalysis({
        kind: 'REPORT_ANALYSIS',
        title: `تحليل بلاغات ${data.window} يوم`,
        payload: { ...data, narration: narration.text },
        model: narration.model || null,
        createdBy: actor.user.id
      }).catch(() => null);
      return ok({ kind: body.kind, data, narration: narration.text });
    }

    if (body.kind === 'performance') {
      if (!hasPermission(principal, 'staff.daily.read') && !hasPermission(principal, 'supervisor.read')) {
        await requirePermission(actor.user, 'staff.daily.read');
      }
      const data = await analysePerformance(body.days ?? 7);
      const narration = body.narrate
        ? await narrate('حلّل أداء فريق الدعم واذكر أهم فجوة وأول خطوة.', data)
        : { text: null, model: '' };
      await recordAnalysis({
        kind: 'PERFORMANCE_ANALYSIS',
        title: `تحليل أداء ${data.window} يوم`,
        payload: { ...data, narration: narration.text },
        model: narration.model || null,
        createdBy: actor.user.id
      }).catch(() => null);
      return ok({ kind: body.kind, data, narration: narration.text });
    }

    if (body.kind === 'technical') {
      await requirePermission(actor.user, 'settings.read');
      const data = await analyseTechnical();
      const narration = body.narrate
        ? await narrate('لخّص الحالة التقنية دي واذكر أول إصلاح مطلوب.', data)
        : { text: null, model: '' };
      await recordAnalysis({
        kind: 'TECHNICAL_ANALYSIS',
        title: 'فحص تقني',
        payload: { ...data, narration: narration.text },
        model: narration.model || null,
        createdBy: actor.user.id
      }).catch(() => null);
      return ok({ kind: body.kind, data, narration: narration.text });
    }

    await requirePermission(actor.user, 'staff.manage');
    const data = await planTasks();
    await recordAnalysis({
      kind: 'TASK_PLAN',
      title: 'اقتراح توزيع مهام',
      payload: data,
      createdBy: actor.user.id
    }).catch(() => null);
    return ok({ kind: 'tasks', data, narration: null });
  } catch (e) {
    return handleError(e);
  }
}

/** The last stored analyses, newest first. */
export async function GET(req: Request) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor, 'settings.read');
    const url = new URL(req.url);
    const kind = url.searchParams.get('kind') || undefined;
    const analyses = await prisma.oracleAnalysis.findMany({
      where: kind ? { kind: kind as never } : {},
      orderBy: { createdAt: 'desc' },
      take: 20
    });
    return ok({ analyses });
  } catch (e) {
    return handleError(e);
  }
}
