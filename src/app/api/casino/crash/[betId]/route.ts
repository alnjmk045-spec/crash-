import { requireUser } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { readCrashRound } from '@/lib/casino/crash-live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Where the rise is right now. This is a read: it does not settle anything, so
 * a page refresh or a prefetch can never end a round behind the player's back.
 */
export async function GET(_req: Request, { params }: { params: { betId: string } }) {
  try {
    const user = await requireUser();
    await checkRateLimit(`casino-crash-status:${user.id}`, 240, 60);
    return ok(await readCrashRound(user.id, params.betId));
  } catch (error) {
    return handleError(error);
  }
}
