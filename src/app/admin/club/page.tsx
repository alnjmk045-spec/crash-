'use client';

import { useCallback, useEffect, useState } from 'react';
import { ConfirmButton } from '@/components/ConfirmButton';
import { AdminHeading, Badge, Panel, State, Td, Th } from '@/components/admin/AdminUI';
import { api, money } from '@/lib/client';
import './admin-club.css';

type Tab = 'overview' | 'accounts' | 'deposits' | 'withdrawals' | 'agents' | 'payouts' | 'kyc' | 'tournaments' | 'games' | 'audit';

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

type AgentMemberRow = {
  id: string;
  username: string;
  country: string;
  status: string;
  createdAt: string;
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

type ClubAccountRow = {
  id: string;
  username: string;
  email: string;
  country: string;
  status: string;
  kycStatus: string;
  createdAt: string;
  lastLoginAt: string | null;
  wallet: { balance: number; locked: number } | null;
};

type PayoutRow = {
  id: string;
  amount: number;
  method: string;
  destination: string;
  status: string;
  rejectionReason: string | null;
  createdAt: string;
  agent: { id: string; code: string; name: string; balance: number } | null;
};

type KycRow = {
  id: string;
  accountId: string;
  kind: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  note: string | null;
  createdAt: string;
  account: { username: string; email: string; country: string; kycStatus: string } | null;
};

type TournamentRow = {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  kind: string;
  game: string | null;
  entryFee: number;
  prizePool: number;
  status: string;
  startsAt: string;
  endsAt: string;
  minRounds: number;
  entries: number;
};

type FlaggedRow = {
  id: string;
  accountId: string;
  rounds: number;
  turnover: number;
  net: number;
  bestMultiplier: number;
  flagReason: string | null;
  tournament: { slug: string; titleEn: string } | null;
  account: { username: string } | null;
};

const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'نظرة عامة' },
  { key: 'accounts', label: 'الحسابات والأرصدة' },
  { key: 'deposits', label: 'الإيداعات' },
  { key: 'withdrawals', label: 'السحب' },
  { key: 'agents', label: 'الوكلاء' },
  { key: 'games', label: 'الألعاب' },
  { key: 'audit', label: 'سجل التغييرات' }
];

/** One id per credit attempt, so a retry credits once. */
function rid() {
  try {
    return crypto.randomUUID();
  } catch {
    return `c_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 11px',
  borderRadius: 10,
  border: '1px solid rgba(212,175,55,0.28)',
  background: 'rgba(255,255,255,0.04)',
  color: 'inherit',
  fontSize: 13
};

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
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [kyc, setKyc] = useState<KycRow[]>([]);
  const [tournaments, setTournaments] = useState<TournamentRow[]>([]);
  const [flagged, setFlagged] = useState<FlaggedRow[]>([]);
  // Each tab loads its own data, so one denied or failing call blanks only that tab.
  const [tabLoad, setTabLoad] = useState<Record<string, { loading: boolean; error: string | null }>>({});
  const curLoad = tabLoad[tab] ?? { loading: tab !== 'accounts', error: null };
  const loading = curLoad.loading;
  const error = curLoad.error;
  const [flash, setFlash] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);
  // Club accounts: search, the create form, and one credit draft per account.
  const [accounts, setAccounts] = useState<ClubAccountRow[]>([]);
  const [accountQuery, setAccountQuery] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);
  const [newAccount, setNewAccount] = useState({ username: '', email: '', password: '' });
  const [credits, setCredits] = useState<Record<string, { amount: string; reason: string }>>({});
  // Agents: the create form, the code copy button, and one member list opened at a time.
  const [newAgent, setNewAgent] = useState({ code: '', name: '', email: '', phone: '' });
  const [agentBusy, setAgentBusy] = useState(false);
  const [membersFor, setMembersFor] = useState<{
    agent: { id: string; code: string; name: string };
    members: AgentMemberRow[];
  } | null>(null);
  const [membersBusy, setMembersBusy] = useState(false);

  const load = useCallback(async () => {
    const run = async (key: string, fn: () => Promise<void>) => {
      setTabLoad((m) => ({ ...m, [key]: { loading: true, error: null } }));
      try {
        await fn();
        setTabLoad((m) => ({ ...m, [key]: { loading: false, error: null } }));
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'فشل تحميل بيانات الكازينو';
        setTabLoad((m) => ({ ...m, [key]: { loading: false, error: msg } }));
      }
    };
    await Promise.all([
      run('overview', async () => setStats(await api<Stats>('/api/admin/club/stats'))),
      run('deposits', async () => setDeposits((await api<{ requests: DepositRow[] }>('/api/admin/club/deposits')).requests ?? [])),
      run('withdrawals', async () =>
        setWithdrawals((await api<{ requests: WithdrawalRow[] }>('/api/admin/club/withdrawals')).requests ?? [])
      ),
      run('agents', async () => setAgents((await api<{ agents: AgentRow[] }>('/api/admin/club/agents')).agents ?? [])),
      run('games', async () => setGames((await api<{ games: GameRow[] }>('/api/admin/club/games')).games ?? [])),
      run('audit', async () => {
        const l = await api<unknown>('/api/admin/club/audit');
        const x = l as { entries?: AuditRow[]; logs?: AuditRow[] };
        setAudit(x.entries ?? x.logs ?? []);
      }),
      run('payouts', async () =>
        setPayouts((await api<{ requests: PayoutRow[] }>('/api/admin/club/agent-payouts')).requests ?? [])
      ),
      run('kyc', async () => setKyc((await api<{ documents: KycRow[] }>('/api/admin/club/kyc')).documents ?? [])),
      run('tournaments', async () => {
        const to = await api<{ tournaments: TournamentRow[]; flagged: FlaggedRow[] }>('/api/admin/club/tournaments');
        setTournaments(to.tournaments ?? []);
        setFlagged(to.flagged ?? []);
      })
    ]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const loadAccounts = useCallback(async (q: string) => {
    try {
      const data = await api<{ accounts: ClubAccountRow[] }>(
        `/api/admin/club/accounts${q ? `?q=${encodeURIComponent(q)}` : ''}`
      );
      setAccounts(data.accounts ?? []);
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : 'فشل تحميل حسابات النادي' });
    }
  }, []);

  useEffect(() => {
    if (tab === 'accounts') void loadAccounts(accountQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function createClubAccount() {
    setAccountBusy(true);
    setFlash(null);
    try {
      const res = await api<{ account: { username: string }; password: string | null }>('/api/admin/club/accounts', {
        method: 'POST',
        json: {
          username: newAccount.username.trim(),
          email: newAccount.email.trim(),
          ...(newAccount.password.trim() ? { password: newAccount.password.trim() } : {})
        }
      });
      setFlash({
        tone: 'good',
        text: res.password
          ? `تم إنشاء ${res.account.username}. كلمة المرور تُعرض مرة واحدة: ${res.password} — انسخها الآن.`
          : `تم إنشاء ${res.account.username}.`
      });
      setNewAccount({ username: '', email: '', password: '' });
      await loadAccounts(accountQuery);
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : 'فشل إنشاء الحساب' });
    } finally {
      setAccountBusy(false);
    }
  }

  async function creditAccount(row: ClubAccountRow) {
    const draft = credits[row.id] ?? { amount: '', reason: '' };
    const egp = Number(draft.amount);
    const minor = Math.round(egp * 100);
    if (!Number.isFinite(egp) || minor <= 0) {
      setFlash({ tone: 'bad', text: 'اكتب مبلغًا صحيحًا بالجنيه' });
      return;
    }
    if (draft.reason.trim().length < 3) {
      setFlash({ tone: 'bad', text: 'السبب مطلوب (٣ أحرف على الأقل)' });
      return;
    }
    setAccountBusy(true);
    setFlash(null);
    try {
      const res = await api<{ replay: boolean; transaction: { balanceAfter: number } }>('/api/admin/club/credit', {
        method: 'POST',
        json: { accountId: row.id, amount: minor, reason: draft.reason.trim(), requestId: rid() }
      });
      setFlash({
        tone: 'good',
        text: `${res.replay ? 'هذا الإيداع مسجّل بالفعل' : 'تم إيداع'} ${egp.toFixed(2)} في ${row.username}. الرصيد الآن ${money(
          res.transaction.balanceAfter,
          'EGP'
        )}`
      });
      setCredits((c) => ({ ...c, [row.id]: { amount: '', reason: '' } }));
      await loadAccounts(accountQuery);
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : 'فشل إيداع الرصيد' });
    } finally {
      setAccountBusy(false);
    }
  }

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

  async function reviewPayout(id: string, action: 'APPROVE' | 'REJECT') {
    const reason = action === 'REJECT' ? window.prompt('\u0633\u0628\u0628 \u0627\u0644\u0631\u0641\u0636 (\u0627\u062e\u062a\u064a\u0627\u0631\u064a)') ?? undefined : undefined;
    try {
      await api('/api/admin/club/agent-payouts', { method: 'POST', json: { id, action, reason } });
      setFlash({ tone: 'good', text: action === 'APPROVE' ? '\u062a\u0645 \u0627\u0639\u062a\u0645\u0627\u062f \u0635\u0631\u0641 \u0627\u0644\u0639\u0645\u0648\u0644\u0629' : '\u062a\u0645 \u0631\u0641\u0636 \u0627\u0644\u0637\u0644\u0628 \u0648\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u0645\u0628\u0644\u063a' });
      await load();
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : '\u0641\u0634\u0644 \u062a\u0646\u0641\u064a\u0630 \u0627\u0644\u0625\u062c\u0631\u0627\u0621' });
    }
  }

  async function reviewKyc(id: string, action: 'APPROVE' | 'REJECT') {
    const note = window.prompt(action === 'REJECT' ? '\u0633\u0628\u0628 \u0627\u0644\u0631\u0641\u0636 (\u0627\u062e\u062a\u064a\u0627\u0631\u064a)' : '\u0645\u0644\u0627\u062d\u0638\u0629 (\u0627\u062e\u062a\u064a\u0627\u0631\u064a)') ?? undefined;
    try {
      await api('/api/admin/club/kyc', { method: 'POST', json: { id, action, note } });
      setFlash({ tone: 'good', text: action === 'APPROVE' ? '\u062a\u0645 \u0627\u0639\u062a\u0645\u0627\u062f \u0627\u0644\u0645\u0633\u062a\u0646\u062f' : '\u062a\u0645 \u0631\u0641\u0636 \u0627\u0644\u0645\u0633\u062a\u0646\u062f' });
      await load();
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : '\u0641\u0634\u0644 \u062a\u0646\u0641\u064a\u0630 \u0627\u0644\u0625\u062c\u0631\u0627\u0621' });
    }
  }

  async function cancelTournament(slug: string) {
    try {
      await api('/api/admin/club/tournaments', { method: 'POST', json: { slug, action: 'CANCEL' } });
      setFlash({ tone: 'good', text: '\u062a\u0645 \u0625\u0644\u063a\u0627\u0621 \u0627\u0644\u0628\u0637\u0648\u0644\u0629' });
      await load();
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : '\u0641\u0634\u0644 \u0627\u0644\u0625\u0644\u063a\u0627\u0621' });
    }
  }

  async function clearFlag(slug: string, accountId: string) {
    try {
      await api('/api/admin/club/tournaments', { method: 'POST', json: { slug, action: 'CLEAR_FLAG', accountId } });
      await load();
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : '\u0641\u0634\u0644 \u0625\u0644\u063a\u0627\u0621 \u0627\u0644\u062a\u0639\u0644\u064a\u0645' });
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
    try {
      const res = await api<{ password?: string }>('/api/admin/club/agents', { method: 'PATCH', json: { id: a.id, resetPassword: true } });
      setFlash({ tone: 'good', text: `كلمة مرور جديدة لـ ${a.code}: ${res.password ?? '—'} (تُعرض مرة واحدة فقط)` });
      await load();
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : 'فشل إعادة التعيين' });
    }
  }

  async function createAgent() {
    setAgentBusy(true);
    setFlash(null);
    try {
      const res = await api<{ agent: { id: string; code: string; name: string }; password?: string }>(
        '/api/admin/club/agents',
        {
          method: 'POST',
          json: {
            code: newAgent.code.trim(),
            name: newAgent.name.trim(),
            email: newAgent.email.trim() || undefined,
            phone: newAgent.phone.trim() || undefined
          }
        }
      );
      setFlash({
        tone: 'good',
        text: `تم إنشاء الوكيل ${res.agent.code}. كلمة المرور: ${res.password ?? '—'} (تُعرض مرة واحدة فقط)`
      });
      setNewAgent({ code: '', name: '', email: '', phone: '' });
      await load();
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : 'فشل إنشاء الوكيل' });
    } finally {
      setAgentBusy(false);
    }
  }

  async function copyAgentCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setFlash({ tone: 'good', text: `تم نسخ الكود ${code}` });
    } catch {
      setFlash({ tone: 'bad', text: `تعذّر النسخ التلقائي. الكود: ${code}` });
    }
  }

  async function loadMembers(a: AgentRow) {
    setMembersBusy(true);
    setFlash(null);
    try {
      const res = await api<{ agent: { id: string; code: string; name: string }; members: AgentMemberRow[] }>(
        `/api/admin/club/agents/members?agentId=${encodeURIComponent(a.id)}`
      );
      setMembersFor(res);
    } catch (e) {
      setFlash({ tone: 'bad', text: e instanceof Error ? e.message : 'فشل تحميل أعضاء الوكيل' });
    } finally {
      setMembersBusy(false);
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
        <div className="ac-alert" data-tone={flash.tone} style={{ marginBottom: 14 }}>
          {flash.text}
        </div>
      )}

      <div className="ac-tabs" role="tablist" aria-label="أقسام الكازينو">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className="ac-tab"
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <State loading={loading} error={error} />

      {!loading && !error && tab === 'accounts' && (
        <>
          <Panel>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 240px' }}>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>ابحث باسم المستخدم أو البريد</div>
                <input
                  style={inputStyle}
                  value={accountQuery}
                  onChange={(e) => setAccountQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void loadAccounts(accountQuery);
                  }}
                  placeholder="username أو email"
                />
              </div>
              <button type="button" className="ac-btn ac-btn-line" onClick={() => void loadAccounts(accountQuery)}>
                بحث
              </button>
              <button
                type="button"
                className="ac-btn ac-btn-line"
                onClick={() => {
                  setAccountQuery('');
                  void loadAccounts('');
                }}
              >
                كل الحسابات
              </button>
            </div>
          </Panel>

          <Panel>
            <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 10 }}>إنشاء حساب نادٍ</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>اسم المستخدم</div>
                <input
                  style={inputStyle}
                  value={newAccount.username}
                  onChange={(e) => setNewAccount((a) => ({ ...a, username: e.target.value }))}
                  placeholder="test_account"
                />
              </div>
              <div>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>البريد</div>
                <input
                  style={inputStyle}
                  value={newAccount.email}
                  onChange={(e) => setNewAccount((a) => ({ ...a, email: e.target.value }))}
                  placeholder="test@example.com"
                />
              </div>
              <div>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>كلمة المرور (اتركها فارغة لتوليدها)</div>
                <input
                  style={inputStyle}
                  value={newAccount.password}
                  onChange={(e) => setNewAccount((a) => ({ ...a, password: e.target.value }))}
                  placeholder="تُولَّد تلقائيًا"
                />
              </div>
            </div>
            <div style={{ marginTop: 10, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ac-btn ac-btn-gold"
                disabled={accountBusy || !newAccount.username.trim() || !newAccount.email.trim()}
                onClick={() => void createClubAccount()}
              >
                إنشاء الحساب
              </button>
              <span style={{ fontSize: 12, opacity: 0.7 }}>الدولة مصر وتاريخ الميلاد 1990-01-01، والحساب يبدأ برصيد صفر.</span>
            </div>
          </Panel>

          <Panel>
            <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 10 }}>حسابات النادي</div>
            {accounts.length === 0 ? (
              <div style={{ fontSize: 13, opacity: 0.7 }}>لا حسابات مطابقة.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr>
                      <Th>الحساب</Th>
                      <Th>البريد</Th>
                      <Th>الدولة</Th>
                      <Th>الحالة</Th>
                      <Th>الرصيد</Th>
                      <Th>أُنشئ</Th>
                      <Th>إيداع رصيد</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((row) => {
                      const draft = credits[row.id] ?? { amount: '', reason: '' };
                      return (
                        <tr key={row.id}>
                          <Td>{row.username}</Td>
                          <Td>{row.email}</Td>
                          <Td>{row.country}</Td>
                          <Td>
                            <Badge tone={tone(row.status)}>{row.status}</Badge>
                          </Td>
                          <Td>{money(row.wallet?.balance ?? 0, 'EGP')}</Td>
                          <Td>{new Date(row.createdAt).toLocaleDateString('ar-EG')}</Td>
                          <Td>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                              <input
                                style={{ ...inputStyle, width: 90 }}
                                inputMode="decimal"
                                value={draft.amount}
                                onChange={(e) =>
                                  setCredits((c) => ({ ...c, [row.id]: { ...draft, amount: e.target.value } }))
                                }
                                placeholder="جنيه"
                                aria-label={`مبلغ الإيداع لـ ${row.username}`}
                              />
                              <input
                                style={{ ...inputStyle, width: 170 }}
                                value={draft.reason}
                                onChange={(e) =>
                                  setCredits((c) => ({ ...c, [row.id]: { ...draft, reason: e.target.value } }))
                                }
                                placeholder="السبب (مطلوب)"
                                aria-label={`سبب الإيداع لـ ${row.username}`}
                              />
                              <button
                                type="button"
                                className="ac-btn ac-btn-gold"
                                disabled={accountBusy}
                                onClick={() => void creditAccount(row)}
                              >
                                إيداع
                              </button>
                            </div>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ marginTop: 10, fontSize: 12, opacity: 0.7 }}>
              كل إيداع يُسجَّل في دفتر النادي وفي سجل التغييرات باسم الموظف والسبب والمبلغ. هذا إيداع رصيد لعب فقط، وليس
              إيداع أموال ولا سحبها.
            </div>
          </Panel>
        </>
      )}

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
                        <button type="button" className="ac-btn ac-btn-gold" onClick={() => review('deposits', r.id, 'APPROVE')}>
                          اعتماد
                        </button>
                        <button type="button" className="ac-btn ac-btn-ghost" onClick={() => review('deposits', r.id, 'REJECT')}>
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
                        <button type="button" className="ac-btn ac-btn-gold" onClick={() => review('withdrawals', r.id, 'APPROVE')}>
                          اعتماد
                        </button>
                        <button type="button" className="ac-btn ac-btn-ghost" onClick={() => review('withdrawals', r.id, 'REJECT')}>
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
        <>
          <Panel>
            <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 4 }}>إنشاء وكيل</div>
            <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 10 }}>
              وكيل تسويق: كود يدعو به اللاعبين، وترى تحت كل وكيل من سجّل بكوده. لا عمولات ولا أرصدة في هذه الشاشة.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>الكود</div>
                <input
                  style={inputStyle}
                  value={newAgent.code}
                  onChange={(e) => setNewAgent((a) => ({ ...a, code: e.target.value }))}
                  placeholder="MARKET01"
                  aria-label="كود الوكيل"
                />
              </div>
              <div>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>الاسم</div>
                <input
                  style={inputStyle}
                  value={newAgent.name}
                  onChange={(e) => setNewAgent((a) => ({ ...a, name: e.target.value }))}
                  placeholder="اسم الوكيل"
                  aria-label="اسم الوكيل"
                />
              </div>
              <div>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>البريد (اختياري)</div>
                <input
                  style={inputStyle}
                  value={newAgent.email}
                  onChange={(e) => setNewAgent((a) => ({ ...a, email: e.target.value }))}
                  placeholder="agent@example.com"
                  aria-label="بريد الوكيل"
                />
              </div>
              <div>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>الهاتف (اختياري)</div>
                <input
                  style={inputStyle}
                  value={newAgent.phone}
                  onChange={(e) => setNewAgent((a) => ({ ...a, phone: e.target.value }))}
                  placeholder="01xxxxxxxxx"
                  aria-label="هاتف الوكيل"
                />
              </div>
            </div>
            <div style={{ marginTop: 10, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ac-btn ac-btn-gold"
                disabled={agentBusy || newAgent.code.trim().length < 2 || newAgent.name.trim().length < 2}
                onClick={() => void createAgent()}
              >
                إنشاء الوكيل
              </button>
              <span style={{ fontSize: 12, opacity: 0.7 }}>
                تُولَّد كلمة مرور لوحة الوكيل وتُعرض مرة واحدة بعد الإنشاء.
              </span>
            </div>
          </Panel>

          <Panel>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <Th>الكود</Th>
                  <Th>الاسم</Th>
                  <Th>الحالة</Th>
                  <Th>اللاعبون</Th>
                  <Th>دخول اللوحة</Th>
                  <Th>إجراء</Th>
                </tr>
              </thead>
              <tbody>
                {agents.map((a) => (
                  <tr key={a.id}>
                    <Td>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'monospace', fontWeight: 800 }}>{a.code}</span>
                        <button
                          type="button"
                          className="ac-btn ac-btn-ghost"
                          onClick={() => void copyAgentCode(a.code)}
                          aria-label={`نسخ كود ${a.code}`}
                        >
                          نسخ
                        </button>
                      </div>
                    </Td>
                    <Td>{a.name}</Td>
                    <Td>
                      <Badge tone={tone(a.status)}>{a.status}</Badge>
                    </Td>
                    <Td>
                      <button
                        type="button"
                        className="ac-btn ac-btn-line"
                        disabled={membersBusy}
                        onClick={() => void loadMembers(a)}
                      >
                        {a._count?.accounts ?? 0} لاعب
                      </button>
                    </Td>
                    <Td>{a.hasLogin ? 'مفعّل' : 'معطّل'}</Td>
                    <Td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="ac-btn ac-btn-line" onClick={() => toggleAgent(a)}>
                          {a.status === 'ACTIVE' ? 'إيقاف' : 'تفعيل'}
                        </button>
                        <ConfirmButton
                          className="ac-btn ac-btn-ghost"
                          label="كلمة مرور"
                          question={`إعادة تعيين كلمة مرور الوكيل ${a.code}؟`}
                          onConfirm={() => resetAgentPassword(a)}
                        />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
            {agents.length === 0 && <div style={{ fontSize: 13, opacity: 0.7, marginTop: 10 }}>لا وكلاء بعد.</div>}
          </Panel>

          {membersFor && (
            <Panel>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
                <div style={{ fontSize: 14, fontWeight: 800 }}>لاعبو الوكيل {membersFor.agent.code}</div>
                <span style={{ fontSize: 12, opacity: 0.7 }}>
                  {membersFor.members.length} لاعب سجّل بهذا الكود
                </span>
                <button type="button" className="ac-btn ac-btn-ghost" onClick={() => setMembersFor(null)}>
                  إغلاق
                </button>
              </div>
              {membersFor.members.length === 0 ? (
                <div style={{ fontSize: 13, opacity: 0.7 }}>لا أحد سجّل بهذا الكود بعد.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr>
                        <Th>الحساب</Th>
                        <Th>الدولة</Th>
                        <Th>الحالة</Th>
                        <Th>تاريخ التسجيل</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {membersFor.members.map((m) => (
                        <tr key={m.id}>
                          <Td>{m.username}</Td>
                          <Td>{m.country}</Td>
                          <Td>
                            <Badge tone={tone(m.status)}>{m.status}</Badge>
                          </Td>
                          <Td>{new Date(m.createdAt).toLocaleDateString('ar-EG')}</Td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          )}
        </>
      )}

      {!loading && !error && tab === 'payouts' && (
        <Panel>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Th>\u0627\u0644\u062a\u0627\u0631\u064a\u062e</Th>
                <Th>\u0627\u0644\u0648\u0643\u064a\u0644</Th>
                <Th>\u0627\u0644\u0645\u0628\u0644\u063a</Th>
                <Th>\u0627\u0644\u0637\u0631\u064a\u0642\u0629</Th>
                <Th>\u0627\u0644\u062d\u0627\u0644\u0629</Th>
                <Th>\u0625\u062c\u0631\u0627\u0621</Th>
              </tr>
            </thead>
            <tbody>
              {payouts.map((r) => (
                <tr key={r.id}>
                  <Td>{new Date(r.createdAt).toLocaleString('ar-EG')}</Td>
                  <Td>{r.agent ? `${r.agent.code} \u00b7 ${r.agent.name}` : '\u2014'}</Td>
                  <Td>{money(r.amount, 'USD')}</Td>
                  <Td>{r.method}</Td>
                  <Td><Badge tone={tone(r.status)}>{r.status}</Badge></Td>
                  <Td>
                    {r.status === 'PENDING' ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="ac-btn ac-btn-gold" onClick={() => reviewPayout(r.id, 'APPROVE')}>\u0627\u0639\u062a\u0645\u0627\u062f</button>
                        <button type="button" className="ac-btn ac-btn-line" onClick={() => reviewPayout(r.id, 'REJECT')}>\u0631\u0641\u0636</button>
                      </div>
                    ) : (
                      <span style={{ opacity: 0.6 }}>{r.rejectionReason ?? '\u2014'}</span>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
          {payouts.length === 0 && <p style={{ opacity: 0.7 }}>\u0644\u0627 \u062a\u0648\u062c\u062f \u0637\u0644\u0628\u0627\u062a \u0633\u062d\u0628 \u0628\u0639\u062f.</p>}
        </Panel>
      )}

      {!loading && !error && tab === 'kyc' && (
        <Panel>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Th>\u0627\u0644\u062a\u0627\u0631\u064a\u062e</Th>
                <Th>\u0627\u0644\u0644\u0627\u0639\u0628</Th>
                <Th>\u0627\u0644\u0646\u0648\u0639</Th>
                <Th>\u0627\u0644\u0645\u0644\u0641</Th>
                <Th>\u0627\u0644\u062d\u062c\u0645</Th>
                <Th>\u0627\u0644\u062d\u0627\u0644\u0629</Th>
                <Th>\u0625\u062c\u0631\u0627\u0621</Th>
              </tr>
            </thead>
            <tbody>
              {kyc.map((d) => (
                <tr key={d.id}>
                  <Td>{new Date(d.createdAt).toLocaleString('ar-EG')}</Td>
                  <Td>{d.account?.username ?? '\u2014'}</Td>
                  <Td>{d.kind}</Td>
                  <Td>{d.fileName}</Td>
                  <Td>{Math.round(d.sizeBytes / 1024)} KB</Td>
                  <Td><Badge tone={tone(d.status)}>{d.status}</Badge></Td>
                  <Td>
                    {d.status === 'PENDING' ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="ac-btn ac-btn-gold" onClick={() => reviewKyc(d.id, 'APPROVE')}>\u0627\u0639\u062a\u0645\u0627\u062f</button>
                        <button type="button" className="ac-btn ac-btn-line" onClick={() => reviewKyc(d.id, 'REJECT')}>\u0631\u0641\u0636</button>
                      </div>
                    ) : (
                      <span style={{ opacity: 0.6 }}>{d.note ?? '\u2014'}</span>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
          {kyc.length === 0 && <p style={{ opacity: 0.7 }}>\u0644\u0627 \u062a\u0648\u062c\u062f \u0645\u0633\u062a\u0646\u062f\u0627\u062a \u0628\u0639\u062f.</p>}
        </Panel>
      )}

      {!loading && !error && tab === 'tournaments' && (
        <Panel>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Th>\u0627\u0644\u0628\u0637\u0648\u0644\u0629</Th>
                <Th>\u0627\u0644\u0646\u0648\u0639</Th>
                <Th>\u0627\u0644\u0644\u0639\u0628\u0629</Th>
                <Th>\u0627\u0644\u062d\u0627\u0644\u0629</Th>
                <Th>\u0627\u0644\u0645\u0634\u0627\u0631\u0643\u0648\u0646</Th>
                <Th>\u0627\u0644\u062c\u0648\u0627\u0626\u0632</Th>
                <Th>\u0625\u062c\u0631\u0627\u0621</Th>
              </tr>
            </thead>
            <tbody>
              {tournaments.map((t) => (
                <tr key={t.id}>
                  <Td>{t.titleAr}</Td>
                  <Td>{t.kind}</Td>
                  <Td>{t.game ?? '\u0627\u0644\u0643\u0644'}</Td>
                  <Td><Badge tone={t.status === 'CANCELLED' ? 'red' : 'green'}>{t.status}</Badge></Td>
                  <Td>{t.entries}</Td>
                  <Td>{money(t.prizePool, 'USD')}</Td>
                  <Td>
                    {t.status !== 'CANCELLED' && (
                      <ConfirmButton
                        className="ac-btn ac-btn-line"
                        label="إلغاء"
                        question="إلغاء البطولة؟"
                        onConfirm={() => cancelTournament(t.slug)}
                      />
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
          {tournaments.length === 0 && <p style={{ opacity: 0.7 }}>\u0644\u0627 \u062a\u0648\u062c\u062f \u0628\u0637\u0648\u0644\u0627\u062a \u0628\u0639\u062f.</p>}

          <h3 style={{ marginTop: 22 }}>\u0625\u0634\u0627\u0631\u0627\u062a \u0627\u0644\u0646\u0632\u0627\u0647\u0629</h3>
          {flagged.length === 0 ? (
            <p style={{ opacity: 0.7 }}>\u0644\u0627 \u062a\u0648\u062c\u062f \u0625\u0634\u0627\u0631\u0627\u062a.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 10 }}>
              <thead>
                <tr>
                  <Th>\u0627\u0644\u0628\u0637\u0648\u0644\u0629</Th>
                  <Th>\u0627\u0644\u0644\u0627\u0639\u0628</Th>
                  <Th>\u0627\u0644\u062c\u0648\u0644\u0627\u062a</Th>
                  <Th>\u0627\u0644\u062d\u062c\u0645</Th>
                  <Th>\u0635\u0627\u0641\u064a</Th>
                  <Th>\u0627\u0644\u0633\u0628\u0628</Th>
                  <Th>\u0625\u062c\u0631\u0627\u0621</Th>
                </tr>
              </thead>
              <tbody>
                {flagged.map((f) => (
                  <tr key={f.id}>
                    <Td>{f.tournament?.titleEn ?? '\u2014'}</Td>
                    <Td>{f.account?.username ?? '\u2014'}</Td>
                    <Td>{f.rounds}</Td>
                    <Td>{money(f.turnover, 'USD')}</Td>
                    <Td>{money(f.net, 'USD')}</Td>
                    <Td>{f.flagReason ?? '\u2014'}</Td>
                    <Td>
                      <button type="button" className="ac-btn ac-btn-ghost" onClick={() => clearFlag(f.tournament?.slug ?? '', f.accountId)}>\u0625\u0644\u063a\u0627\u0621 \u0627\u0644\u062a\u0639\u0644\u064a\u0645</button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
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
                    <button type="button" className="ac-btn ac-btn-line" onClick={() => toggleGame(g, 'enabled')}>
                      {g.enabled ? 'مفعّلة' : 'معطّلة'}
                    </button>
                  </Td>
                  <Td>
                    <button type="button" className="ac-btn ac-btn-line" onClick={() => toggleGame(g, 'demoEnabled')}>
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
