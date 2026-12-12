import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { spinWheel } from '@/lib/wheel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Take today's spin. The body carries nothing: the tier, the streak and the
 * points are decided here, and the unique (member, Cairo day) row is what makes
 * a second spin impossible.
 */
export async function POST() {
  try {
    const user = await requireUser();
    await checkRateLimit(`wheel-spin:${user.id}`, 20, 3600);
    return ok(await spinWheel(user.id));
  } catch (e) {
    return handleError(e);
  }
}
