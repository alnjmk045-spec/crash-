import { ok, fail, handleError } from '@/lib/http';
import { accrueCommissions } from '@/lib/partners';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Cron entry point for partner commissions.
 *
 * Vercel Cron calls this with `Authorization: Bearer $CRON_SECRET`; an external
 * scheduler can use `?secret=$CRON_SECRET`. Without a secret the endpoint is
 * disabled rather than left open.
 */
function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get('authorization') || '';
  if (header === `Bearer ${secret}`) return true;
  return new URL(req.url).searchParams.get('secret') === secret;
}

export async function GET(req: Request) {
  try {
    if (!authorized(req)) return fail(401, 'غير مصرّح', 'UNAUTHORIZED');
    const result = await accrueCommissions({ hours: 48 });
    return ok(result);
  } catch (e) {
    return handleError(e);
  }
}
