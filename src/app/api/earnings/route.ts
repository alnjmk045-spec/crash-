import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { earningsSummary, availableCents, isPayoutsEnabled, withdrawalWindow } from '@/lib/earnings';
import { getSettings } from '@/lib/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const [summary, ledger, payouts, settings, available] = await Promise.all([
      earningsSummary(user.id),
      prisma.earningsLedger.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { campaign: { select: { name: true } } }
      }),
      prisma.payout.findMany({ where: { userId: user.id }, orderBy: { requestedAt: 'desc' }, take: 20 }),
      getSettings(),
      availableCents(user.id)
    ]);
    return ok({
      summary,
      availableCents: available,
      ledger,
      payouts,
      payoutsEnabled: isPayoutsEnabled() && settings.payoutsEnabled,
      minPayoutCents: settings.minPayoutCents,
      dailyWithdrawCapCents: settings.dailyWithdrawCapCents,
      withdrawn24hCents: (await withdrawalWindow(user.id, settings.dailyWithdrawCapCents)).usedCents
    });
  } catch (e) {
    return handleError(e);
  }
}
