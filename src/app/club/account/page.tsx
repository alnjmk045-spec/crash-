import { cookies } from 'next/headers';
import { getClubAccount } from '@/lib/club/auth';
import { prisma } from '@/lib/db';
import { ClubSignInPrompt } from '@/components/club/ClubSignInPrompt';
import { AccountClient } from '@/components/club/AccountClient';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Account' };

export default async function ClubAccountPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const account = await getClubAccount().catch(() => null);
  if (!account) return <ClubSignInPrompt ar={ar} what={ar ? 'إعدادات الحساب' : 'Account settings'} />;

  const [wallet, kycDocuments] = await Promise.all([
    prisma.clubWallet.findUnique({ where: { accountId: account.id } }),
    prisma.clubKycDocument.findMany({
      where: { accountId: account.id },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, kind: true, fileName: true, sizeBytes: true, status: true, createdAt: true }
    })
  ]);
  const currency = wallet?.currency ?? account.currency;

  return (
    <>
      <div className="club-section-head">
        <h2>{ar ? 'إعدادات الحساب' : 'Account settings'}</h2>
        <span>{account.username}</span>
      </div>

      <div className="club-panel" style={{ marginBottom: 16 }}>
        <div className="club-row">
          <span>{ar ? 'اسم المستخدم' : 'Username'}</span>
          <strong>{account.username}</strong>
        </div>
        <div className="club-row">
          <span>{ar ? 'البريد الإلكتروني' : 'Email'}</span>
          <strong>{account.email}</strong>
        </div>
        <div className="club-row">
          <span>{ar ? 'الدولة' : 'Country'}</span>
          <strong>{account.country}</strong>
        </div>
        <div className="club-row">
          <span>{ar ? 'العملة' : 'Currency'}</span>
          <strong>{currency}</strong>
        </div>
        <div className="club-row">
          <span>{ar ? 'الوكيل المرتبط' : 'Linked agent'}</span>
          <strong>{account.agentId ? (ar ? 'مرتبط' : 'Linked') : ar ? 'لا يوجد' : 'None'}</strong>
        </div>
      </div>

      <AccountClient
        lang={lang}
        documents={kycDocuments.map((d) => ({
          id: d.id,
          kind: d.kind,
          fileName: d.fileName,
          sizeBytes: d.sizeBytes,
          status: d.status,
          createdAt: d.createdAt.toISOString()
        }))}
        currency={currency}
        initial={{
          kycStatus: account.kycStatus,
          ageVerified: account.ageVerified,
          selfExcludedUntil: account.selfExcludedUntil ? account.selfExcludedUntil.toISOString() : null,
          dailyDepositLimit: account.dailyDepositLimit,
          dailyLossLimit: account.dailyLossLimit,
          sessionLimitMin: account.sessionLimitMin
        }}
      />
    </>
  );
}
