'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminHeading, Badge, Panel, State, Td, Th } from '@/components/admin/AdminUI';
import { api, money } from '@/lib/client';

type Tab = 'overview' | 'deposits' | 'withdrawals' | 'agents' | 'games' | 'audit';

type Stats = {
  mode: string;
  accounts: number;
  activeAgents: number;
  pendingDeposits: number;
  pendingWithdrawals: number;
  rounds: number;
  rounds24h: number;
  totalStake: number;
  totalPayout: number;
  houseMargin: number;
  liability: number;
  lockedFunds: number;
  byGame: { slug: string; game: string; titleEn: string; rounds: number; stake: number; payout: number }[];
};

type DepositRow = {
  id: string;
  amount: number;
  method: string;
  reference: string | null;
  status: string;
  createdAt: string;
  account: { username: string; email: string; country: string; kycStatus: string } | null;
};

type WithdrawalRow = {
  id: string;
  amount: number;
  method: string;
  destination: string;
  status: string;
  createdAt: string;
  account: { username: string; email: string; country: string; kycStatus: string } | null;
};

type AgentRow = {
  id: string;
  code: string;
  name: string;
  email: string | null;
  status: string;
  commissionBps: number;
  balance: number;
  hasLogin: boolean;
  _count?: { accounts: number; commissions: number };
};

type GameRow = {
  slug: string;
  titleEn: string;
  titleAr: string;
  category: string;
  rtp: string;
  enabled: boolean;
  demoEnabled: boolean;
  minBet: number;
  maxBet: number;
  maxPayout: number;
};

type AuditRow = { id: string; action: string; actorType: string; actorId: string | null; targetType: string | null; targetId: string | null; createdAt: string };

const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'نظرة عامة' },
  { key: 'deposits', label: 'الإيداعات' },
  { key: 'withdrawals', label: 'السحب' },
  { key: 'agents', label: 'الوكلاء' },
  { key: 'games', label: 'الألعاب' },
  { key: 'audit', label: 'سجل التغييرات' }
];

function tone(status: string): 'gold' | 'green' | 'red' | 'amber' | 'muted' {
  if (status === 'APPROVED' || status === 'ACTIVE') return 'green';
  if (status === 'REJECTED' || status === 'SUSPENDED') return 'red';
  if (status === 'PENDING') return 'amber';
  return 'muted';
}

export default function AdminClubPage() {
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<Stats | null>(null);
  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [games, setGames] = useState<GameRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, d, w, a, g, l] = await Promise.all([
        api<Stats>('/api/admin/club/stats'),
        api<{ requests: DepositRow[] }>('/api/admin/club/deposits'),
        api<{ requests: WithdrawalRow[] }>('/api/admin/club/withdrawals'),
        api<{ agents: AgentRow[] }>('/api/admin/club/agents'),
        api<{ games: GameRow[] }>('/api/admin/club/games'),
        api<{ entries: AuditRow[] }>('/api/admin/club/audit')
      ]);
      setStats(s);
      setDeposits(d.requests ?? []);
      setWithdrawals(w.requests ?? []);
      setAgents(a.agents ?? []);
      setGames(g.games ?? []);
      setAudit((l as unknown as { entries?: AuditRow[]; logs?: AuditRow[] }).entries ?? (l as unknown as { logs?: AuditRow[] }).logs ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'فشل تحميل بيانات الكازينو');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function review(kind: 'deposits' | 'withdrawals', id: string, action: 'APPROVE' | 'REJECT') {
    const reason = action === 'REJECT' ? window.prompt('سبب الرفض (اختياري)') ?? undefined : undefined;
    try {
      await api(`/api/admin/club/${kind}`, { method: 'POST', json: { id, action, reason } });
      setFlash({ tone: 'good', text: action === 'APPROVE' ? 'تم اعتماد الطلب' : 'تم رفض الطلب' });
      await load();
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : 'فشل تنفيذ الإجراء' });
    }
  }

  async function toggleGame(g: GameRow, field: 'enabled' | 'demoEnabled') {
    try {
      await api('/api/admin/club/games', { method: 'PATCH', json: { slug: g.slug, [field]: !g[field] } });
      await load();
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : 'فشل تحديث اللعبة' });
    }
  }

  async function toggleAgent(a: AgentRow) {
    try {
      await api('/api/admin/club/agents', {
        method: 'PATCH',
        json: { id: a.id, status: a.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }
      });
      await load();
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : 'فشل تحديث الوكيل' });
    }
  }

  async function resetAgentPassword(a: AgentRow) {
    if (!window.confirm(`إعادة تعيين كلمة مرور الوكيل ${a.code}؟`)) return;
    try {
      const res = await api<{ password?: string }>('/api/admin/club/agents', { method: 'PATCH', json: { id: a.id, resetPassword: true } });
      setFlash({ tone: 'good', text: `كلمة مرور جديدة لـ ${a.code}: ${res.password ?? '—'} (تُعرض مرة واحدة فقط)` });
      await load();
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : 'فشل إعادة التعيين' });
    }
  }

  return (
    <>
      <AdminHeading
        title="FORTRESS CLUB — إدارة الكازينو"
        subtitle="نظام منفصل تمامًا عن محافظ المنصة. الإيداع والسحب بمراجعة بشرية، والألعاب أصلية بمولّد أرقام على الخادم."
        action={stats ? <Badge tone={stats.mode === 'LIVE' ? 'green' : 'amber'}>{stats.mode === 'LIVE' ? 'وضع مباشر' : 'وضع تجريبي'}</Badge> : undefined}
      />

      {flash && (
        <div className="club-alert" data-tone={flash.tone} style={{ marginBottom: 14 }}>
          {flash.text}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={tab === t.key ? 'club-btn club-btn-gold' : 'club-btn club-btn-line'}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <State loading={loading} error={error} />

      {!loading && !error && tab === 'overview' && stats && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            {[
              { label: 'حسابات الكازينو', value: stats.accounts },
              { label: 'وكلاء نشطون', value: stats.activeAgents },
              { label: 'إيداعات معلّقة', value: stats.pendingDeposits },
              { label: 'سحب معلّق', value: stats.pendingWithdrawals },
              { label: 'جولات (24س)', value: stats.rounds24h },
              { label: 'إجمالي الجولات', value: stats.rounds },
              { label: 'هامش المنصة', value: money(stats.houseMargin, 'USD') },
              { label: 'التزامات المحافظ', value: money(stats.liability, 'USD') },
              { label: 'أموال محتجزة', value: money(stats.lockedFunds, 'USD') }
            ].map((c) => (
              <Panel key={c.label}>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>{c.label}</div>
                <div style={{ fontSize: 22, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{c.value}</div>
              </Panel>
            ))}
          </div>

          <Panel>
            <h3 style={{ marginTop: 0 }}>الأداء حسب اللعبة</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <Th>اللعبة</Th>
                  <Th>الجولات</Th>
                  <Th>الرهانات</Th>
                  <Th>المدفوعات</Th>
                  <Th>الهامش</Th>
                </tr>
              </thead>
              <tbody>
                {stats.byGame.map((g) => (
                  <tr key={g.slug}>
                    <Td>{g.titleEn}</Td>
                    <Td>{g.rounds}</Td>
                    <Td>{money(g.stake, 'USD')}</Td>
                    <Td>{money(g.payout, 'USD')}</Td>
                    <Td>{money(g.stake - g.payout, 'USD')}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </>
      )}

      {!loading && !error && tab === 'deposits' && (
        <Panel>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Th>التاريخ</Th>
                <Th>اللاعب</Th>
                <Th>المبلغ</Th>
                <Th>الطريقة</Th>
                <Th>المرجع</Th>
                <Th>الحالة</Th>
                <Th>إجراء</Th>
              </tr>
            </thead>
            <tbody>
              {deposits.map((r) => (
                <tr key={r.id}>
                  <Td>{new Date(r.createdAt).toLocaleString('ar-EG')}</Td>
                  <Td>{r.account?.username ?? '—'}</Td>
                  <Td>{money(r.amount, 'USD')}</Td>
                  <Td>{r.method}</Td>
                  <Td>{r.reference ?? '—'}</Td>
                  <Td>
                    <Badge tone={tone(r.status)}>{r.status}</Badge>
                  </Td>
                  <Td>
                    {r.status === 'PENDING' && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="club-btn club-btn-gold" onClick={() => review('deposits', r.id, 'APPROVE')}>
                          اعتماد
                        </button>
                        <button type="button" className="club-btn club-btn-ghost" onClick={() => review('deposits', r.id, 'REJECT')}>
                          رفض
                        </button>
                      </div>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {!loading && !error && tab === 'withdrawals' && (
        <Panel>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Th>التاريخ</Th>
                <Th>اللاعب</Th>
                <Th>المبلغ</Th>
                <Th>الطريقة</Th>
                <Th>الوجهة</Th>
                <Th>الحالة</Th>
                <Th>إجراء</Th>
              </tr>
            </thead>
            <tbody>
              {withdrawals.map((r) => (
                <tr key={r.id}>
                  <Td>{new Date(r.createdAt).toLocaleString('ar-EG')}</Td>
                  <Td>{r.account?.username ?? '—'}</Td>
                  <Td>{money(r.amount, 'USD')}</Td>
                  <Td>{r.method}</Td>
                  <Td>{r.destination}</Td>
                  <Td>
                    <Badge tone={tone(r.status)}>{r.status}</Badge>
                  </Td>
                  <Td>
                    {r.status === 'PENDING' && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="club-btn club-btn-gold" onClick={() => review('withdrawals', r.id, 'APPROVE')}>
                          اعتماد
                        </button>
                        <button type="button" className="club-btn club-btn-ghost" onClick={() => review('withdrawals', r.id, 'REJECT')}>
                          رفض
                        </button>
                      </div>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {!loading && !error && tab === 'agents' && (
        <Panel>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Th>الكود</Th>
                <Th>الاسم</Th>
                <Th>الحالة</Th>
                <Th>العمولة</Th>
                <Th>الرصيد</Th>
                <Th>اللاعبون</Th>
                <Th>دخول اللوحة</Th>
                <Th>إجراء</Th>
              </tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.id}>
                  <Td>{a.code}</Td>
                  <Td>{a.name}</Td>
                  <Td>
                    <Badge tone={tone(a.status)}>{a.status}</Badge>
                  </Td>
                  <Td>{(a.commissionBps / 100).toFixed(2)}%</Td>
                  <Td>{money(a.balance, 'USD')}</Td>
                  <Td>{a._count?.accounts ?? 0}</Td>
                  <Td>{a.hasLogin ? 'مفعّل' : 'معطّل'}</Td>
                  <Td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="club-btn club-btn-line" onClick={() => toggleAgent(a)}>
                        {a.status === 'ACTIVE' ? 'إيقاف' : 'تفعيل'}
                      </button>
                      <button type="button" className="club-btn club-btn-ghost" onClick={() => resetAgentPassword(a)}>
                        كلمة مرور
                      </button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {!loading && !error && tab === 'games' && (
        <Panel>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Th>اللعبة</Th>
                <Th>الفئة</Th>
                <Th>RTP</Th>
                <Th>مفعّلة</Th>
                <Th>تجريبي</Th>
                <Th>حد أدنى</Th>
                <Th>حد أقصى</Th>
              </tr>
            </thead>
            <tbody>
              {games.map((g) => (
                <tr key={g.slug}>
                  <Td>{g.titleAr} / {g.titleEn}</Td>
                  <Td>{g.category}</Td>
                  <Td>{g.rtp}</Td>
                  <Td>
                    <button type="button" className="club-btn club-btn-line" onClick={() => toggleGame(g, 'enabled')}>
                      {g.enabled ? 'مفعّلة' : 'معطّلة'}
                    </button>
                  </Td>
                  <Td>
                    <button type="button" className="club-btn club-btn-line" onClick={() => toggleGame(g, 'demoEnabled')}>
                      {g.demoEnabled ? 'متاح' : 'مغلق'}
                    </button>
                  </Td>
                  <Td>{money(g.minBet, 'USD')}</Td>
                  <Td>{money(g.maxBet, 'USD')}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {!loading && !error && tab === 'audit' && (
        <Panel>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Th>التاريخ</Th>
                <Th>الإجراء</Th>
                <Th>الفاعل</Th>
                <Th>الهدف</Th>
              </tr>
            </thead>
            <tbody>
              {audit.map((e) => (
                <tr key={e.id}>
                  <Td>{new Date(e.createdAt).toLocaleString('ar-EG')}</Td>
                  <Td>{e.action}</Td>
                  <Td>{e.actorType}{e.actorId ? ` · ${e.actorId.slice(0, 8)}` : ''}</Td>
                  <Td>{e.targetType ?? '—'}</Td>
                </tr>
              ))}
            </tbody>
          </table>
          {audit.length === 0 && <p style={{ opacity: 0.7 }}>لا توجد مدخلات بعد.</p>}
        </Panel>
      )}
    </>
  );
}
