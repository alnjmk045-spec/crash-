import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { SPORTS_ENABLED } from '@/lib/feature-flags';
import { checkRateLimit } from '@/lib/rate-limit';
import { placePrediction } from '@/lib/sports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  eventId: z.string().min(1),
  pick: z.enum(['HOME', 'DRAW', 'AWAY']),
  stake: z.number().int().positive()
});

export async function POST(req: Request) {
  if (!SPORTS_ENABLED) return fail(404, 'Not found', 'NOT_FOUND');
  try {
    const user = await requireUser();
    await checkRateLimit(`sports-predict:${user.id}`, 60, 3600);
    const body = schema.parse(await readJson(req));
    const result = await placePrediction(user.id, body.eventId, body.pick, body.stake);
    return ok(result);
  } catch (e) {
    return handleError(e);
  }
}
