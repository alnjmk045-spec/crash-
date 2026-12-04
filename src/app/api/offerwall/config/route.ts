import { prisma } from '@/lib/db';
import { ok, handleError, ApiError } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { activeWall, getOfferwallConfig, wallUrlFor } from '@/lib/offerwall';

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

    if (!wall) return ok({ enabled: false, wall: null, balance: account?.balance ?? 0 });

    const settings = config.networks[wall.network];
    return ok({
      enabled: true,
      network: wall.network,
      url: wallUrlFor(wall.url, user.id, settings.appId),
      creditsPerUnit: settings.creditsPerUnit,
      balance: account?.balance ?? 0
    });
  } catch (e) {
    if (e instanceof ApiError) return handleError(e);
    return handleError(e);
  }
}
