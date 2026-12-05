import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { loadSessions } from '@/lib/games/data';
import { challengeProgress } from '@/lib/games/challenges';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The member's own challenge progress, measured from verified sessions. No prizes, no points. */
export async function GET() {
  try {
    const user = await requireUser();
    const sessions = await loadSessions(user.id, 500);
    return ok({ prizes: false, challenges: challengeProgress(sessions) });
  } catch (e) {
    return handleError(e);
  }
}
