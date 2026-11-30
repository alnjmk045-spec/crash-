import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { claimDailyDemo } from '@/lib/wallet';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const user = await requireUser();
    await checkRateLimit(`wallet-daily:${user.id}`, 10, 3600);
    const result = await claimDailyDemo(user.id);
    return ok(result);
  } catch (e) {
    return handleError(e);
  }
}
