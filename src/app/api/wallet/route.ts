import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { getBalances, history, ensureAccounts, DAILY_DEMO_GRANT, MAX_DEMO_BALANCE, type LedgerKind } from '@/lib/wallet';
import { getSettings } from '@/lib/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    await ensureAccounts(user.id);
    const url = new URL(req.url);
    const kindParam = url.searchParams.get('ledger');
    const kind = ['PLAY', 'DEMO', 'REWARD', 'CASH'].includes(kindParam ?? '')
      ? (kindParam as LedgerKind)
      : undefined;
    const take = Number(url.searchParams.get('take') ?? 50);

    const [balances, entries, settings] = await Promise.all([
      getBalances(user.id),
      history(user.id, { kind, take }),
      getSettings()
    ]);

    return ok({
      balances,
      entries,
      dailyDemo: { amount: DAILY_DEMO_GRANT, cap: MAX_DEMO_BALANCE },
      cashEnabled: false,
      payoutsEnabled: Boolean(settings.payoutsEnabled) && false,
      note: 'المحفظة النقدية والسحب معطّلان حتى تفعيل وضع التشغيل الحقيقي من بيئة الإنتاج.',
      noteEn: 'The cash balance and withdrawals are disabled until live mode is enabled in production.'
    });
  } catch (e) {
    return handleError(e);
  }
}
