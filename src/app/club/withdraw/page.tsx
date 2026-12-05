import { cookies } from 'next/headers';
import { getClubAccount } from '@/lib/club/auth';
import { prisma } from '@/lib/db';
import { money } from '@/lib/client';
import { clubMode } from '@/lib/club/compliance';
import { CLUB_MONEY } from '@/lib/club/money';
import { ClubSignInPrompt } from '@/components/club/ClubSignInPrompt';
import { WithdrawForm } from '@/components/club/WithdrawForm';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Withdraw' };

const STATUS: Record<string, { ar: string; en: string; tone: string }> = {
  PENDING: { ar: 'قيد المراجعة', en: 'Pending review', tone: 'warn' },
  APPROVED: { ar: 'مقبول', en: 'Approved', tone: 'good' },
  REJECTED: { ar: 'مرفوض', en: 'Rejected', tone: 'bad' },
  CANCELLED: { ar: 'ملغى', en: 'Cancelled', tone: 'bad' }
};

const METHOD: Record<string, { ar: string; en: string }> = {
  AGENT_CASH: { ar: 'نقدًا عبر وكيل', en: 'Agent cash' },
  BANK_TRANSFER: { ar: 'تحويل بنكي', en: 'Bank transfer' },
  CRYPTO: { ar: 'عملة رقمية', en: 'Crypto' }
};

export default async function ClubWithdrawPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const account = await getClubAccount().catch(() => null);
  if (!account) return <ClubSignInPrompt ar={ar} what={ar ? 'طلب السحب' : 'Withdrawals'} />;

  const [wallet, requests] = await Promise.all([
    prisma.clubWallet.findUnique({ where: { accountId: account.id } }),
    prisma.clubWithdrawalRequest.findMany({ where: { accountId: account.id }, orderBy: { createdAt: 'desc' }, take: 50 })
  ]);

  const currency = wallet?.currency ?? account.currency;
  const locale = ar ? 'ar-EG' : 'en-US';
  const mode = clubMode();

  return (
    <>
      <div className="club-section-head">
        <h2>{ar ? 'سحب الأرباح' : 'Withdraw funds'}</h2>
        <span>{mode === 'LIVE' ? (ar ? 'وضع مباشر' : 'Live mode') : ar ? 'وضع تجريبي' : 'Sandbox'}</span>
      </div>

      <div className="club-alert" data-tone={mode === 'LIVE' ? 'warn' : 'bad'} style={{ marginBottom: 16 }}>
        {mode === 'LIVE'
          ? ar
            ? 'يُحجز المبلغ فورًا عند الطلب ولا يخرج إلا بعد موافقة الإدارة. السحب يتطلب توثيق هوية مكتمل.'
            : 'The amount is held the moment you request it and leaves only after staff approval. Withdrawals require completed identity verification.'
          : ar
            ? 'السحب معطّل في الوضع التجريبي. كل الأرصدة الحالية أرصدة اختبار ولا يمكن تحويلها إلى أموال حقيقية.'
            : 'Withdrawals are disabled in sandbox mode. All current balances are test credits and cannot be converted to real money.'}
      </div>

      <div className="club-stage">
        <WithdrawForm
          lang={lang}
          min={CLUB_MONEY.MIN_WITHDRAWAL}
          max={CLUB_MONEY.MAX_WITHDRAWAL}
          currency={currency}
          available={wallet?.balance ?? 0}
          kycStatus={account.kycStatus}
          liveMode={mode === 'LIVE'}
        />

        <div className="club-panel">
          <h3 style={{ marginTop: 0 }}>{ar ? 'حالة الحساب' : 'Account status'}</h3>
          <div className="club-row">
            <span>{ar ? 'الرصيد المتاح' : 'Available'}</span>
            <strong style={{ color: 'var(--c-gold-hi)' }}>{money(wallet?.balance ?? 0, currency, locale)}</strong>
          </div>
          <div className="club-row">
            <span>{ar ? 'محتجز للسحب' : 'On hold'}</span>
            <strong>{money(wallet?.locked ?? 0, currency, locale)}</strong>
          </div>
          <div className="club-row">
            <span>{ar ? 'توثيق الهوية' : 'Identity (KYC)'}</span>
            <strong>{account.kycStatus}</strong>
          </div>
          <div className="club-row">
            <span>{ar ? 'العمر موثّق' : 'Age verified'}</span>
            <strong>{account.ageVerified ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No'}</strong>
          </div>
          <p className="club-hint" style={{ marginTop: 12 }}>
            {ar
              ? 'الحد الأدنى للسحب والرسوم معلنة قبل التأكيد. لا توجد رسوم مخفية، ولا يتم السحب إلى حساب لا يخص صاحب الحساب.'
              : 'The minimum and any fee are shown before you confirm. There are no hidden fees and funds are never sent to a third-party account.'}
          </p>
        </div>
      </div>

      <div className="club-section-head" style={{ marginTop: 26 }}>
        <h2>{ar ? 'طلبات السحب' : 'Withdrawal requests'}</h2>
        <span>{requests.length}</span>
      </div>

      {requests.length === 0 ? (
        <div className="club-empty">{ar ? 'لا توجد طلبات سحب بعد.' : 'No withdrawal requests yet.'}</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="club-table">
            <thead>
              <tr>
                <th>{ar ? 'التاريخ' : 'Date'}</th>
                <th>{ar ? 'المبلغ' : 'Amount'}</th>
                <th>{ar ? 'الطريقة' : 'Method'}</th>
                <th>{ar ? 'الوجهة' : 'Destination'}</th>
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
                    <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.destination}</td>
                    <td>
                      <span className="club-tag" data-tone={s.tone}>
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
