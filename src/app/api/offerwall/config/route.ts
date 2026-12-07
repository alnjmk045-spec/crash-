import { prisma } from '@/lib/db';
import { ok, handleError, ApiError } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import {
  activeWall,
  getOfferSpendSettings,
  getOfferwallConfig,
  myOfferConversions,
  offerTotals,
  wallUrlFor
} from '@/lib/offerwall';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** What the offer wall page needs: which wall is open, and the member's credit balance. */
export async function GET() {
  try {
    const user = await requireUser();
    const config = await getOfferwallConfig();
    const wall = activeWall(config);

    const account = await prisma.walletAccount.findUnique({
      where: { userId_kind: { userId: user.id, kind: 'OFFER' } },
      select: { balance: true }
    });
    const spend = await getOfferSpendSettings();
    const pendingVip = await prisma.offerwallRedemption.findFirst({
      where: { userId: user.id, kind: 'VIP_MONTH', status: 'PENDING' },
      select: { id: true }
    });
    const history = await myOfferConversions(user.id);
    const common = {
      history,
      totals: offerTotals(history),
      balance: account?.balance ?? 0,
      vipMonthCredits: spend.vipMonthCredits,
      creditsPerEgp: spend.creditsPerEgp,
      storeDiscountMaxPercent: spend.storeDiscountMaxPercent,
      vipPending: Boolean(pendingVip)
    };

    if (!wall) return ok({ enabled: false, wall: null, ...common });

    const settings = config.networks[wall.network];
    return ok({
      enabled: true,
      network: wall.network,
      url: wallUrlFor(wall.url, user.id, settings.appId),
      creditsPerUnit: settings.creditsPerUnit,
      ...common
    });
  } catch (e) {
    if (e instanceof ApiError) return handleError(e);
    return handleError(e);
  }
}
