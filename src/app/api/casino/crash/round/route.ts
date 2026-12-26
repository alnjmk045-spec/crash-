import { requireUser } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { roundView } from '@/lib/casino/crash-round';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The round everyone is in right now.
 *
 * The answer is derived from the server clock alone, so every player asking at
 * the same moment gets the same round id and the same phase. The crash point is
 * absent until the round is over.
 */
export async function GET() {
  try {
    const user = await requireUser();
    await checkRateLimit(`casino-crash-round:${user.id}`, 600, 60);
    return ok(roundView());
  } catch (error) {
    return handleError(error);
  }
}
