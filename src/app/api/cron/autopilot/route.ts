import { ok, fail, handleError } from '@/lib/http';
import { runDueRules } from '@/lib/autopilot';
import { runShiftBoundarySweep } from '@/lib/shift-sweep';
import { contentAutopilotEnabled, runContentAutopilot } from '@/lib/autopilot-content';
import { runDueScheduledReports } from '@/lib/scheduled-reports';
import { accrueCommissions } from '@/lib/partners';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Cron entry point for the AutoPilot engine.
 *
 * Vercel Cron calls this with `Authorization: Bearer $CRON_SECRET`.
 * Any external scheduler can use `?secret=$CRON_SECRET` instead.
 * If CRON_SECRET is unset the endpoint is disabled rather than left open.
 */
function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get('authorization') || '';
  if (header === `Bearer ${secret}`) return true;
  const url = new URL(req.url);
  return url.searchParams.get('secret') === secret;
}

export async function GET(req: Request) {
  try {
    if (!authorized(req)) {
      return fail(401, 'غير مصرّح', 'UNAUTHORIZED');
    }
    const results = await runDueRules(10);
    const shifts = await runShiftBoundarySweep().catch(() => ({ sent: 0 }));
    // Content drafts ride on the same wake-up, but only when they were switched on.
    const content = (await contentAutopilotEnabled())
      ? await runContentAutopilot().catch(() => [])
      : [];
    // Scheduled reports ride this same wake-up, so they need no cron entry.
    const reports = await runDueScheduledReports(10).catch(() => []);
    // Partner commissions ride this wake-up too: the ledger is idempotent, so a
    // missed day is caught up by the next run and nothing is paid twice.
    const commissions = await accrueCommissions({ hours: 48 }).catch(() => ({ scanned: 0, written: 0, skipped: 0 }));
    return ok({
      ran: results.length,
      results,
      scheduledReports: reports,
      commissions,
      shiftAlerts: shifts.sent,
      contentDrafts: content,
      at: new Date().toISOString()
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  return GET(req);
}
