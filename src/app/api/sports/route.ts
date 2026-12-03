import { requireUser } from '@/lib/auth';
import { ok, fail, handleError } from '@/lib/http';
import { listEvents, myPredictions, SPORTS_LIMITS } from '@/lib/sports';
import { SPORTS_ENABLED } from '@/lib/feature-flags';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  if (!SPORTS_ENABLED) return fail(404, 'Not found', 'NOT_FOUND');
  try {
    const user = await requireUser();
    const [events, predictions] = await Promise.all([listEvents(), myPredictions(user.id)]);
    return ok({ events, predictions, limits: SPORTS_LIMITS, demoOnly: true });
  } catch (e) {
    return handleError(e);
  }
}
