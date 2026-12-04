import { ok, fail, readJson, handleError } from '@/lib/http';
import { bump, type MetricName } from '@/lib/metrics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The counters a browser may report itself. Nothing about the visitor is stored. */
const ALLOWED: MetricName[] = ['landing_view', 'signup_start'];

export async function POST(req: Request) {
  try {
    const body = (await readJson(req)) as { name?: string };
    const name = body?.name as MetricName | undefined;
    if (!name || !ALLOWED.includes(name)) return fail(400, 'اسم غير معروف', 'BAD_METRIC');
    await bump(name);
    return ok({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
