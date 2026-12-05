import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { playLimits, playWindow } from '@/lib/play-limits';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Midnight in Cairo, as the day boundary the player actually experiences. */
function startOfCairoDay(now = new Date()): Date {
  const cairo = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Cairo' }));
  const offsetMs = now.getTime() - cairo.getTime();
  const cairoMidnight = new Date(cairo.getFullYear(), cairo.getMonth(), cairo.getDate()).getTime();
  return new Date(cairoMidnight + offsetMs);
}

/**
 * How long this member has played today, against their daily budget.
 * Real sessions only: finished ones contribute their duration, and a session
 * still open contributes the time since it started.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const since = startOfCairoDay();

    const sessions = await prisma.gameSession
      .findMany({
        where: { userId: user.id, startedAt: { gte: since } },
        select: { durationMs: true, startedAt: true, status: true }
      })
      .catch(() => []);

    const now = Date.now();
    const playedMs = sessions.reduce((total, s) => {
      if (s.status === 'STARTED') return total + Math.max(0, now - s.startedAt.getTime());
      return total + Math.max(0, s.durationMs || 0);
    }, 0);

    const limits = playLimits();
    return ok({
      limits,
      window: playWindow({ playedMs, sessions: sessions.length }, limits),
      /** The reminder is advisory; nothing in the game loop is blocked by it. */
      advisory: true
    });
  } catch (e) {
    return handleError(e);
  }
}
