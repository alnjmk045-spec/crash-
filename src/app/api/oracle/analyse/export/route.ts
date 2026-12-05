import { z } from 'zod';
import { handleError, readJson } from '@/lib/http';
import { hasPermission, requirePermission } from '@/lib/rbac';
import { oracleActor, requireOracleStaff } from '@/lib/oracle/guard';
import { analyseReports, analysePerformance, analyseTechnical, planTasks } from '@/lib/oracle/analyse';
import { buildAnalysisExport } from '@/lib/oracle/export';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const schema = z.object({
  kind: z.enum(['reports', 'performance', 'technical', 'tasks']),
  days: z.number().int().min(1).max(90).optional(),
  lang: z.enum(['ar', 'en']).optional()
});

/**
 * Download one analysis as a file.
 *
 * The figures are recomputed here with the same functions the screen uses, so
 * the file cannot drift from what the admin just read. The file carries the run
 * time and the source of each figure; a section with no data says so in words.
 */
export async function POST(req: Request) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor);
    const body = schema.parse(await readJson(req));
    const principal = { ...actor.user, permissions: actor.permissions };

    let data;
    if (body.kind === 'reports') {
      await requirePermission(actor.user, 'reports.read');
      data = await analyseReports(body.days ?? 14);
    } else if (body.kind === 'performance') {
      if (!hasPermission(principal, 'staff.daily.read') && !hasPermission(principal, 'supervisor.read')) {
        await requirePermission(actor.user, 'staff.daily.read');
      }
      data = await analysePerformance(body.days ?? 7);
    } else if (body.kind === 'technical') {
      await requirePermission(actor.user, 'settings.read');
      data = await analyseTechnical();
    } else {
      await requirePermission(actor.user, 'staff.manage');
      data = await planTasks();
    }

    const file = buildAnalysisExport({
      kind: body.kind,
      data,
      lang: body.lang ?? 'ar',
      generatedAt: new Date().toISOString(),
      generatedBy: actor.user.username ?? actor.user.id
    });

    return new Response(file.body, {
      status: 200,
      headers: {
        'content-type': file.mime,
        'content-disposition': `attachment; filename="${file.filename}"`,
        'cache-control': 'no-store',
        'x-oracle-rows': String(file.rows)
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
