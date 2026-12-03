import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { runShiftBoundarySweepThrottled } from '@/lib/shift-sweep';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Presence heartbeat. The app calls this periodically while open; the write
 * is throttled to one update per 30 seconds per user so it stays cheap.
 */
export async function POST() {
  try {
    const user = await requireUser();
    const cutoff = new Date(Date.now() - 30_000);
    if (!user.lastActiveAt || user.lastActiveAt < cutoff) {
      await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } }).catch(() => null);
    }
    // Hobby cron is daily-only, so live traffic drives the shift start/end
    // notifier (throttled internally to one sweep every few minutes).
    void runShiftBoundarySweepThrottled();
    return ok({ online: true });
  } catch (e) {
    return handleError(e);
  }
}
