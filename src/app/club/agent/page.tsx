import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getClubAgent } from '@/lib/club/agent-auth';
import { prisma } from '@/lib/db';
import { AgentSignOut } from '@/components/club/AgentSignOut';
import { AgentPayoutForm } from '@/components/club/AgentPayoutForm';
import type { Lang } from '@/lib/i18n';

// Server-safe formatter: '@/lib/client' is a client module and cannot be called from a server page.
function money(cents: number, currency = 'USD', locale = 'en-US'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100);
}

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agent console', robots: { index: false, follow: false } };

export default async function ClubAgentPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const agent = await getClubAgent().catch(() => null);
  if (!agent) redirect('/club/agent/login');

  const [accountCount, commissions, deposits, volume, payoutRequests] = await Promise.all([
    prisma.clubAccount.count({ where: { agentId: agent.id } }),
    prisma.clubAgentCommission.findMany({
      where: { agentId: agent.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { account: { select: { username: true } } }
    }),
    prisma.clubDepositRequest.findMany({
      where: { agentId: agent.id, status: 'APPROVED' },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { account: { select: { username: true } } }
    }),
    prisma.clubDepositRequest.aggregate({ where: { agentId: agent.id, status: 'APPROVED' }, _sum: { amount: true }, _count: true }),
    prisma.clubAgentPayoutRequest.findMany({
      where: { agentId: agent.id },
      orderBy: { createdAt: 'desc' },
      take: 50
    })
  ]);

  const currency = 'USD';
  const locale = ar ? 'ar-EG' : 'en-US';
  const totalVolume = volume._sum.amount ?? 0;

  return (
    <>
      <div className="club-section-head">
        <h2>{ar ? 'لوحة الوكيل' : 'Agent console'}</h2>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <span className="club-tag" data-tone="good">
            {agent.code}
          </span>
          <AgentSignOut lang={lang} />
        </div>
      </div>

      <div className="club-alert" data-tone="warn" style={{ marginBottom: 16 }}>
        {ar
          ? 'هذه لوحة وكيل مستقلة: ترى فقط اللاعبين المرتبطين بك والعمولات المستحقة من هامش المنصة. لا تصل إلى محافظ اللاعبين ولا يمكنك تعديل أرصدتهم.'
          : 'This is an independent agent console: you only see players linked to you and commissions earned from house margin. You cannot reach player wallets or edit their balances.'}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <div className="club-panel">
          <div className="club-card-sub">{ar ? 'رصيد العمولات' : 'Commission balance'}</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--c-gold-hi)', fontVariantNumeric: 'tabular-nums' }}>
            {money(agent.balance, currency, locale)}
          </div>
        </div>
        <div className="club-panel">
          <div className="club-card-sub">{ar ? 'اللاعبون المرتبطون' : 'Linked players'}</div>
          <div style={{ fontSize: 26, fontWeight: 800 }}>{accountCount}</div>
        </div>
        <div className="club-panel">
          <div className="club-card-sub">{ar ? 'حجم الإيداعات المعتمدة' : 'Approved deposit volume'}</div>
          <div style={{ fontSize: 26, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{money(totalVolume, currency, locale)}</div>
        </div>
        <div className="club-panel">
          <div className="club-card-sub">{ar ? 'نسبة العمولة' : 'Commission rate'}</div>
          <div style={{ fontSize: 26, fontWeight: 800 }}>{(agent.commissionBps / 100).toFixed(2)}%</div>
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <AgentPayoutForm
          lang={lang}
          currency={currency}
          balance={agent.balance}
          requests={payoutRequests.map((r) => ({
            id: r.id,
            amount: r.amount,
            method: r.method,
            destination: r.destination,
            status: r.status,
            rejectionReason: r.rejectionReason,
            createdAt: r.createdAt.toISOString()
          }))}
        />
      </div>

      <div className="club-section-head" style={{ marginTop: 26 }}>
        <h2>{ar ? 'آخر العمولات' : 'Recent commissions'}</h2>
        <span>{commissions.length}</span>
      </div>

      {commissions.length === 0 ? (
        <div className="club-empty">{ar ? 'لا توجد عمولات بعد.' : 'No commissions yet.'}</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="club-table">
            <thead>
              <tr>
                <th>{ar ? 'التاريخ' : 'Date'}</th>
                <th>{ar ? 'اللاعب' : 'Player'}</th>
                <th>{ar ? 'العمولة' : 'Commission'}</th>
                <th>{ar ? 'النسبة' : 'Rate'}</th>
              </tr>
            </thead>
            <tbody>
              {commissions.map((c) => (
                <tr key={c.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{new Date(c.createdAt).toLocaleString(locale)}</td>
                  <td>{c.account?.username ?? '—'}</td>
                  <td className="club-pos" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {money(c.amount, currency, locale)}
                  </td>
                  <td>{(c.bps / 100).toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="club-section-head" style={{ marginTop: 26 }}>
        <h2>{ar ? 'إيداعات اللاعبين المعتمدة' : 'Approved player deposits'}</h2>
        <span>{volume._count}</span>
      </div>

      {deposits.length === 0 ? (
        <div className="club-empty">{ar ? 'لا توجد إيداعات معتمدة بعد.' : 'No approved deposits yet.'}</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="club-table">
            <thead>
              <tr>
                <th>{ar ? 'التاريخ' : 'Date'}</th>
                <th>{ar ? 'اللاعب' : 'Player'}</th>
                <th>{ar ? 'المبلغ' : 'Amount'}</th>
                <th>{ar ? 'الطريقة' : 'Method'}</th>
              </tr>
            </thead>
            <tbody>
              {deposits.map((d) => (
                <tr key={d.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{new Date(d.createdAt).toLocaleString(locale)}</td>
                  <td>{d.account?.username ?? '—'}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>{money(d.amount, currency, locale)}</td>
                  <td>{d.method}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="club-hint" style={{ marginTop: 22 }}>
        {ar ? 'لاعب جديد؟ شارك كود الوكيل ' : 'New player? Share the agent code '}
        <strong style={{ color: 'var(--c-gold-hi)' }}>{agent.code}</strong>
        {ar ? ' أثناء إنشاء الحساب ليرتبط بك.' : ' at registration to link them to you.'}{' '}
        <Link href="/club/register" style={{ color: 'var(--c-gold-hi)' }}>
          {ar ? 'صفحة التسجيل' : 'Registration page'}
        </Link>
      </p>
    </>
  );
}
