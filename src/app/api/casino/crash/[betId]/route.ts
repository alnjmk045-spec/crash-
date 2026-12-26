import { requireUser } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { readCrashRound } from '@/lib/casino/crash-live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { betId: string } }) {
  try {
    const user = await requireUser();
    await checkRateLimit(`casino-crash-status:${user.id}`, 180, 60);
    return ok(await readCrashRound(user.id, params.betId));
  } catch (error) {
    return handleError(error);
  }
}
