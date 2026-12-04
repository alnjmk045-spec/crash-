import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { claimCoupon } from '@/lib/coupons';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const me = await requireUser();
    await checkRateLimit(`coupon-claim:${me.id}`, 30, 3600);
    return ok(await claimCoupon(me.id, params.id));
  } catch (e) {
    return handleError(e);
  }
}
