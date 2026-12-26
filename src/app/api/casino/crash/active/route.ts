import { requireUser } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { getActiveCrashRound } from '@/lib/casino/crash-live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The round this player already has in flight, so a reload resumes instead of restarting. */
export async function GET() {
  try {
    const user = await requireUser();
    await checkRateLimit(`casino-crash-active:${user.id}`, 120, 60);
    const active = await getActiveCrashRound(user.id);
    return ok(active ?? { status: 'none' as const });
  } catch (error) {
    return handleError(error);
  }
}
