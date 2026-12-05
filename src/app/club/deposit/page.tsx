import { cookies } from 'next/headers';
import { getClubAccount } from '@/lib/club/auth';
import { prisma } from '@/lib/db';
import { money } from '@/lib/client';
import { clubMode } from '@/lib/club/compliance';
import { CLUB_MONEY } from '@/lib/club/money';
import { ClubSignInPrompt } from '@/components/club/ClubSignInPrompt';
import { DepositForm } from '@/components/club/DepositForm';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Deposit' };

const STATUS: Record<string, { ar: string; en: string; tone: string }> = {
  PENDING: { ar: 'قيد المراجعة', en: 'Pending review', tone: 'warn' },
  APPROVED: { ar: 'مقبول', en: 'Approved', tone: 'good' },
  REJECTED: { ar: 'مرفوض', en: 'Rejected', tone: 'bad' },
  CANCELLED: { ar: 'ملغى', en: 'Cancelled', tone: 'bad' }
};

const METHOD: Record<string, { ar: string; en: string }> = {
  AGENT_CASH: { ar: 'نقدًا عبر وكيل', en: 'Agent cash' },
  BANK_TRANSFER: { ar: 'تحويل بنكي', en: 'Bank transfer' },
  CRYPTO: { ar: 'عملة رقمية', en: 'Crypto' },
  CARD: { ar: 'بطاقة', en: 'Card' }
};

export default async function ClubDepositPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const account = await getClubAccount().catch(() => null);
  if (!account) return <ClubSignInPrompt ar={ar} what={ar ? 'طلب الإيداع' : 'Deposits'} />;

  const [wallet, requests] = await Promise.all([
    prisma.clubWallet.findUnique({ where: { accountId: account.id } }),
    prisma.clubDepositRequest.findMany({ where: { accountId: account.id }, orderBy: { createdAt: 'desc' }, take: 50 })
  ]);

  const currency = wallet?.currency ?? account.currency;
  const locale = ar ? 'ar-EG' : 'en-US';
  const mode = clubMode();

  return (
    <>
      <div className="club-section-head">
        <h2>{ar ? 'إيداع الرصيد' : 'Deposit funds'}</h2>
        <span>{mode === 'LIVE' ? (ar ? 'وضع مباشر' : 'Live mode') : ar ? 'وضع تجريبي' : 'Sandbox'}</span>
      </div>

      <div className="club-alert" data-tone="warn" style={{ marginBottom: 16 }}>
        {mode === 'LIVE'
          ? ar
            ? 'كل إيداع يمر بمراجعة بشرية قبل إضافة الرصيد. لا تُضاف أي مبالغ تلقائيًا، ولا يوجد أي وعد بأرباح.'
            : 'Every deposit is reviewed by a human before credit. Nothing is credited automatically and no profit is ever guaranteed.'
          : ar
            ? 'الوضع التجريبي: كل إيداع هنا رصيد اختبار ولا يمكن سحبه. التفعيل الحقيقي يحتاج موافقة المالك ومراجعة قانونية مستقلة.'
            : 'Sandbox mode: every deposit here is test credit and cannot be withdrawn. Real money needs owner approval and an independent legal review.'}
      </div>

      <div className="club-stage">
        <DepositForm lang={lang} min={CLUB_MONEY.MIN_DEPOSIT} max={CLUB_MONEY.MAX_DEPOSIT} currency={currency} />

        <div className="club-panel">
          <h3 style={{ marginTop: 0 }}>{ar ? 'ملخص الحساب' : 'Account summary'}</h3>
          <div className="club-row">
            <span>{ar ? 'الرصيد المتاح' : 'Available'}</span>
            <strong style={{ color: 'var(--c-gold-hi)' }}>{money(wallet?.balance ?? 0, currency, locale)}</strong>
          </div>
          <div className="club-row">
            <span>{ar ? 'محتجز للسحب' : 'On hold'}</span>
            <strong>{money(wallet?.locked ?? 0, currency, locale)}</strong>
          </div>
          <div className="club-row">
            <span>{ar ? 'الحد اليومي للإيداع' : 'Daily deposit limit'}</span>
            <strong>
              {account.dailyDepositLimit
                ? money(account.dailyDepositLimit, currency, locale)
                : ar
                  ? 'الحد العام'
                  : 'Platform default'}
            </strong>
          </div>
          <p className="club-hint" style={{ marginTop: 12 }}>
            {ar
              ? 'الإيداع متاح عبر وكيل أو تحويل بنكي أو عملة رقمية. لا تُقبل أي طريقة دفع غير موثّقة، ولا تُخزَّن بيانات البطاقة على خوادمنا.'
              : 'Deposits are accepted through an agent, bank transfer or crypto. Undocumented payment methods are refused and card data is never stored on our servers.'}
          </p>
        </div>
      </div>

      <div className="club-section-head" style={{ marginTop: 26 }}>
        <h2>{ar ? 'طلبات الإيداع' : 'Deposit requests'}</h2>
        <span>{requests.length}</span>
      </div>

      {requests.length === 0 ? (
        <div className="club-empty">{ar ? 'لا توجد طلبات إيداع بعد.' : 'No deposit requests yet.'}</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="club-table">
            <thead>
              <tr>
                <th>{ar ? 'التاريخ' : 'Date'}</th>
                <th>{ar ? 'المبلغ' : 'Amount'}</th>
                <th>{ar ? 'الطريقة' : 'Method'}</th>
                <th>{ar ? 'المرجع' : 'Reference'}</th>
                <th>{ar ? 'الحالة' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => {
                const s = STATUS[r.status] ?? { ar: r.status, en: r.status, tone: 'warn' };
                return (
                  <tr key={r.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(r.createdAt).toLocaleString(locale)}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{money(r.amount, currency, locale)}</td>
                    <td>{METHOD[r.method] ? (ar ? METHOD[r.method].ar : METHOD[r.method].en) : r.method}</td>
                    <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.reference ?? '—'}</td>
                    <td>
                      <span className={`club-tag`} data-tone={s.tone}>
                        {ar ? s.ar : s.en}
                      </span>
                      {r.rejectionReason && (
                        <div className="club-hint" style={{ marginTop: 4 }}>
                          {r.rejectionReason}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
