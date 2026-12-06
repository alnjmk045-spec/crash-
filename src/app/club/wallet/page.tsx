import { cookies } from 'next/headers';
import Link from 'next/link';
import { getClubAccount } from '@/lib/club/auth';
import { prisma } from '@/lib/db';
import { clubMode } from '@/lib/club/compliance';
import { ClubSignInPrompt } from '@/components/club/ClubSignInPrompt';
import type { Lang } from '@/lib/i18n';

// Server-safe formatter: '@/lib/client' is a client module and cannot be called from a server page.
function money(cents: number, currency = 'USD', locale = 'en-US'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100);
}

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Wallet' };

const TYPE_LABEL: Record<string, { ar: string; en: string }> = {
  DEPOSIT: { ar: 'إيداع', en: 'Deposit' },
  WITHDRAWAL: { ar: 'سحب', en: 'Withdrawal' },
  BET: { ar: 'رهان', en: 'Bet' },
  WIN: { ar: 'عائد', en: 'Win' },
  BONUS: { ar: 'مكافأة', en: 'Bonus' },
  ADJUSTMENT: { ar: 'تسوية', en: 'Adjustment' },
  COMMISSION: { ar: 'عمولة', en: 'Commission' },
  REVERSAL: { ar: 'إرجاع', en: 'Reversal' }
};

export default async function ClubWalletPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const account = await getClubAccount().catch(() => null);
  if (!account) return <ClubSignInPrompt ar={ar} what={ar ? 'كشف المحفظة' : 'The wallet ledger'} />;

  const [wallet, ledger] = await Promise.all([
    prisma.clubWallet.findUnique({ where: { accountId: account.id } }),
    prisma.clubTransaction.findMany({ where: { accountId: account.id }, orderBy: { createdAt: 'desc' }, take: 60 })
  ]);

  const currency = wallet?.currency ?? account.currency;
  const locale = ar ? 'ar-EG' : 'en-US';

  return (
    <>
      <div className="club-section-head">
        <h2>{ar ? 'محفظة الكازينو' : 'Club wallet'}</h2>
        <span>{clubMode() === 'LIVE' ? (ar ? 'وضع مباشر' : 'Live mode') : ar ? 'وضع تجريبي' : 'Sandbox'}</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <div className="club-panel">
          <div className="club-card-sub">{ar ? 'الرصيد المتاح' : 'Available'}</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--c-gold-hi)', fontVariantNumeric: 'tabular-nums' }}>
            {money(wallet?.balance ?? 0, currency, locale)}
          </div>
        </div>
        <div className="club-panel">
          <div className="club-card-sub">{ar ? 'محتجز للسحب' : 'On hold'}</div>
          <div style={{ fontSize: 26, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{money(wallet?.locked ?? 0, currency, locale)}</div>
        </div>
        <div className="club-panel">
          <div className="club-card-sub">{ar ? 'العملة' : 'Currency'}</div>
          <div style={{ fontSize: 26, fontWeight: 800 }}>{currency}</div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBlockStart: 16, flexWrap: 'wrap' }}>
        <Link href="/club/deposit" className="club-btn club-btn-gold">
          {ar ? 'إيداع' : 'Deposit'}
        </Link>
        <Link href="/club/withdraw" className="club-btn club-btn-line">
          {ar ? 'سحب' : 'Withdraw'}
        </Link>
        <Link href="/club/account" className="club-btn club-btn-ghost">
          {ar ? 'حدود اللعب' : 'Play limits'}
        </Link>
      </div>

      <div className="club-section-head">
        <h2>{ar ? 'كشف الحركات' : 'Ledger'}</h2>
        <span>{ar ? 'كل حركة مرتبطة بمرجع فريد' : 'Every entry carries a unique reference'}</span>
      </div>

      <div className="club-panel" style={{ overflowX: 'auto' }}>
        {ledger.length === 0 ? (
          <div className="club-empty">{ar ? 'لا حركات بعد.' : 'No transactions yet.'}</div>
        ) : (
          <table className="club-table">
            <thead>
              <tr>
                <th>{ar ? 'النوع' : 'Type'}</th>
                <th>{ar ? 'المبلغ' : 'Amount'}</th>
                <th>{ar ? 'الرصيد بعد' : 'Balance after'}</th>
                <th>{ar ? 'الحالة' : 'Status'}</th>
                <th>{ar ? 'ملاحظة' : 'Note'}</th>
                <th>{ar ? 'التاريخ' : 'Date'}</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((t) => (
                <tr key={t.id}>
                  <td>{TYPE_LABEL[t.type]?.[ar ? 'ar' : 'en'] ?? t.type}</td>
                  <td className={`club-num ${t.amount >= 0 ? 'club-pos' : 'club-neg'}`}>
                    {t.amount >= 0 ? '+' : ''}
                    {money(t.amount, currency, locale)}
                  </td>
                  <td className="club-num">{money(t.balanceAfter, currency, locale)}</td>
                  <td>{t.status}</td>
                  <td style={{ maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.note ?? '—'}</td>
                  <td>{t.createdAt.toLocaleString(locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
