import { timingSafeEqual } from 'node:crypto';
import { ok, fail, handleError } from '@/lib/http';
import { runShiftBoundarySweep } from '@/lib/shift-sweep';
import { bump } from '@/lib/metrics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Shift start/end sweep, called every 5 minutes by an external scheduler
 * (GitHub Actions) with `Authorization: Bearer $CRON_SECRET`. Disabled when CRON_SECRET is unset.
 * Safe to call repeatedly: alerts are claimed atomically per staff member, boundary and day.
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
    const r = await runShiftBoundarySweep();
    // Run marker: shows the sweep fired today even when it had nothing to send.
    await bump('shift_sweep_run');
    return ok({ ranAt: new Date().toISOString(), sent: r.sent });
  } catch (e) {
    return handleError(e);
  }
}
