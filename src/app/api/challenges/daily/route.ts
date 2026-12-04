import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { claimDailyChallenge, dailyChallenge } from '@/lib/daily-challenge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ challenge: await dailyChallenge(user.id) });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST() {
  try {
    const user = await requireUser();
    await checkRateLimit(`challenge-claim:${user.id}`, 20, 3600);
    return ok(await claimDailyChallenge(user.id));
  } catch (e) {
    return handleError(e);
  }
}
