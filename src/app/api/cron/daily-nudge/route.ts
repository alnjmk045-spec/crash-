import { timingSafeEqual } from 'node:crypto';
import { ok, fail, handleError } from '@/lib/http';
import { runDailyNudge } from '@/lib/daily-nudge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Evening daily-return nudge, called once a day by an external scheduler with
 * `Authorization: Bearer $CRON_SECRET`. Disabled when CRON_SECRET is unset.
 * Safe to call repeatedly: each member is claimed once per Cairo day.
 */
function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get('authorization') || '';
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  try {
    if (!authorized(req)) return fail(401, 'غير مصرّح', 'UNAUTHORIZED');
    const r = await runDailyNudge();
    return ok({ ranAt: new Date().toISOString(), ...r });
  } catch (e) {
    return handleError(e);
  }
}
