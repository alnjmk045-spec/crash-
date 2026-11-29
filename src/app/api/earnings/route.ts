import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { earningsSummary, isPayoutsEnabled } from '@/lib/earnings';
import { getSettings } from '@/lib/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const [summary, ledger, payouts, settings] = await Promise.all([
      earningsSummary(user.id),
      prisma.earningsLedger.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { campaign: { select: { name: true } } }
      }),
      prisma.payout.findMany({ where: { userId: user.id }, orderBy: { requestedAt: 'desc' }, take: 20 }),
      getSettings()
    ]);
    return ok({
      summary,
      ledger,
      payouts,
      payoutsEnabled: isPayoutsEnabled() && settings.payoutsEnabled,
      minPayoutCents: settings.minPayoutCents,
      notice:
        'الأرباح منفصلة تمامًا عن النقاط. الصرف النقدي لا يعمل إلا بعد ربط مزود دفع مرخّص وتفعيل PAYOUTS_ENABLED.'
    });
  } catch (e) {
    return handleError(e);
  }
}
