import { ok, handleError } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { redeemVipMonth } from '@/lib/offerwall';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Spends the fixed credit price of one VIP month. The credits leave the OFFER
 * wallet here; the membership itself is granted by staff from the admin panel.
 */
export async function POST() {
  try {
    const user = await requireUser();
    const result = await redeemVipMonth(user.id);
    return ok({
      credits: result.credits,
      balance: result.balance,
      redemptionId: result.redemption.id,
      status: result.redemption.status
    });
  } catch (e) {
    return handleError(e);
  }
}
