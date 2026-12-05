import { handleError, ok } from '@/lib/http';
import { getClubAccount } from '@/lib/club/auth';
import { ensureClubWallet } from '@/lib/club/wallet';
import { clubMode } from '@/lib/club/compliance';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const account = await getClubAccount();
    if (!account) return ok({ account: null, mode: clubMode() });
    const wallet = await ensureClubWallet(account.id);
    const agent = account.agentId
      ? await prisma.clubAgent.findUnique({ where: { id: account.agentId }, select: { code: true, name: true } })
      : null;
    return ok({
      mode: clubMode(),
      account: {
        id: account.id,
        username: account.username,
        email: account.email,
        displayName: account.displayName,
        country: account.country,
        currency: account.currency,
        status: account.status,
        kycStatus: account.kycStatus,
        ageVerified: account.ageVerified,
        selfExcludedUntil: account.selfExcludedUntil,
        dailyDepositLimit: account.dailyDepositLimit,
        dailyLossLimit: account.dailyLossLimit,
        sessionLimitMin: account.sessionLimitMin,
        agent
      },
      wallet: { balance: wallet.balance, locked: wallet.locked, currency: wallet.currency }
    });
  } catch (e) {
    return handleError(e);
  }
}
