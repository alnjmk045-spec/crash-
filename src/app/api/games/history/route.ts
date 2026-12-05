import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { loadBets, loadSessions } from '@/lib/games/data';
import { buildHistory, gameStats, recentlyPlayed, totalsByUnit } from '@/lib/games/library';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The member's own results. Points from skill games and the casino balance are
 * reported in separate buckets and never summed.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const [sessions, bets] = await Promise.all([loadSessions(user.id), loadBets(user.id)]);
    const entries = buildHistory(sessions, bets, 100);
    return ok({
      entries,
      totals: totalsByUnit(entries),
      recent: recentlyPlayed(sessions, 12),
      stats: gameStats(sessions)
    });
  } catch (e) {
    return handleError(e);
  }
}
