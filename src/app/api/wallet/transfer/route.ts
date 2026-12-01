import { requireUser } from '@/lib/auth';
import { handleError, ApiError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Wallet-to-wallet transfers are disabled. Casino chips, demo credits, reward
 * points and redeemable points are separate balances with no bridge between them.
 */
export async function POST() {
  try {
    await requireUser();
    throw new ApiError(403, 'التحويل بين المحافظ معطّل / Wallet transfers are disabled', 'TRANSFERS_DISABLED');
  } catch (e) {
    return handleError(e);
  }
}
