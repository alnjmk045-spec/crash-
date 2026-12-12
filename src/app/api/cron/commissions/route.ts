import { ok, fail, handleError } from '@/lib/http';
import { accrueCommissions } from '@/lib/partners';
import { bump } from '@/lib/metrics';
import { prisma } from '@/lib/db';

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
    // Leave a mark. A scheduler that stops calling this route used to look
    // exactly like a program nobody joined: no commissions, no error, nothing.
    const ranAt = new Date().toISOString();
    await bump('commission_run');
    const previous = await prisma.setting.findUnique({ where: { key: 'commissions.lastRunAt' } });
    await prisma.setting.upsert({
      where: { key: 'commissions.lastRunAt' },
      create: { key: 'commissions.lastRunAt', value: ranAt },
      update: { value: ranAt }
    });
    const previousRunAt = typeof previous?.value === 'string' ? previous.value : null;
    return ok({ ...result, ranAt, previousRunAt });
  } catch (e) {
    return handleError(e);
  }
}
