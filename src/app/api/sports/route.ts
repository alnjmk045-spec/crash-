import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { listEvents, myPredictions, SPORTS_LIMITS } from '@/lib/sports';
import { maintainSportsCatalog } from '@/lib/sports-seed';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    // Keep the demo catalog alive (settle finished matches, top up fixtures).
    // Maintenance failure must never break the public endpoint.
    await maintainSportsCatalog().catch(() => {});
    const [events, predictions] = await Promise.all([listEvents(), myPredictions(user.id)]);
    return ok({ events, predictions, limits: SPORTS_LIMITS, demoOnly: true });
  } catch (e) {
    return handleError(e);
  }
}
