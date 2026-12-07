'use client';

import { useState } from 'react';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type PartnerRow = {
  id: string;
  code: string;
  level: 'DIRECTOR' | 'MANAGER' | 'AGENT';
  status: 'APPLIED' | 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
  approvedAt: string | null;
  note: string | null;
  user: { id: string; username: string; email: string; pointsBalance: number };
  parentCode: string | null;
  subPartners: number;
  clicks: number;
  pendingPoints: number;
  approvedPoints: number;
};

type Totals = {
  applied: number;
  active: number;
  suspended: number;
  pendingPoints: number;
  pendingCount: number;
  approvedPoints: number;
  approvedCount: number;
  clicks: number;
  signups: number;
};

type ApplicationRow = {
  id: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW';
  note: string | null;
  parentCode: string | null;
  termsVersion: string | null;
  createdAt: string;
  applicant: { id: string; username: string; email: string; pointsBalance: number; createdAt: string };
};

type DisputeRow = {
  id: string;
  reason: string;
  createdAt: string;
  entry: { id: string; amountPoints: number; level: number; status: 'PENDING' | 'APPROVED' | 'REVERSED'; partnerCode: string; partner: string };
};

type RuleRow = {
  id: string;
  partnerId: string;
  partnerCode: string;
  partner: string;
  ratesBps: number[];
  monthlyCapPoints: number | null;
  note: string | null;
  updatedAt: string;
};

type ThreadRow = { id: string; code: string; username: string; status: string; unread: number };
type ThreadMessage = { id: string; from: 'PARTNER' | 'DESK'; body: string; createdAt: string };

type CommissionRow = {
  id: string;
  partner: string;
  partnerCode: string;
  level: number;
  source: string;
  basisPoints: number;
  rateBps: number;
  amountPoints: number;
  status: 'PENDING' | 'APPROVED' | 'REVERSED';
  createdAt: string;
};

const LEVEL_AR: Record<string, string> = { DIRECTOR: 'مدير شبكة', MANAGER: 'مدير', AGENT: 'وكيل' };
const STATUS_AR: Record<string, string> = { APPLIED: 'طلب', ACTIVE: 'نشط', SUSPENDED: 'موقوف' };
const COMM_AR: Record<string, string> = { PENDING: 'مستحق', APPROVED: 'مدفوع', REVERSED: 'ملغي' };

const pts = (n: number) => n.toLocaleString('en-US');

export default function AdminPartnersPage() {
  const [tab, setTab] = useState<'applications' | 'partners' | 'commissions' | 'messages'>('applications');
  const [msgPartner, setMsgPartner] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [replyMsg, setReplyMsg] = useState('');
  const [level, setLevel] = useState<'AGENT' | 'MANAGER' | 'DIRECTOR'>('AGENT');
  const [disputeNote, setDisputeNote] = useState('');
  const [rulePartnerId, setRulePartnerId] = useState('');
  const [ruleRates, setRuleRates] = useState(['10', '3', '1']);
  const [ruleCap, setRuleCap] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [selected, setSelected] = useState<string[]>([]);

  const partners = useAdminData<{ totals: Totals; items: PartnerRow[]; applications: ApplicationRow[] }>('/api/admin/partners');
  const commissions = useAdminData<{ totals: Totals; items: CommissionRow[]; disputes: DisputeRow[]; rules: RuleRow[] }>(
    '/api/admin/commissions'
  );
  const inbox = useAdminData<{ threads: ThreadRow[]; messages: ThreadMessage[] }>(
    msgPartner ? `/api/admin/partners/messages?partnerId=${msgPartner}` : '/api/admin/partners/messages'
  );

  async function act(partnerId: string, action: 'approve' | 'suspend' | 'activate', level?: PartnerRow['level']) {
    setMsg('');
    setErr('');
    try {
      await api('/api/admin/partners', { method: 'PATCH', json: { id: partnerId, action, level } });
      partners.reload();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    }
  }

  async function review(id: string, decision: 'APPROVED' | 'REJECTED') {
    setMsg('');
    setErr('');
    try {
      await api('/api/admin/partners', {
        method: 'PATCH',
        json: { id, action: 'review', decision, level: decision === 'APPROVED' ? level : undefined }
      });
      setMsg(decision === 'APPROVED' ? 'اتقبل الطلب واتعمل حساب الشريك.' : 'اترفض الطلب.');
      partners.reload();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'فشل قرار الطلب');
    }
  }

  async function resolveDisputeAction(id: string, decision: 'RESOLVED' | 'REJECTED') {
    setMsg('');
    setErr('');
    try {
      await api('/api/admin/commissions', {
        method: 'POST',
        json: { action: 'resolveDispute', id, decision, note: disputeNote || undefined }
      });
      setMsg(decision === 'RESOLVED' ? 'اتقبل الاعتراض واتلغت العمولة.' : 'اترفض الاعتراض.');
      setDisputeNote('');
      commissions.reload();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'فشل قرار الاعتراض');
    }
  }

  async function saveRule(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await api('/api/admin/commissions', {
        method: 'POST',
        json: {
          action: 'setRule',
          partnerId: rulePartnerId,
          ratesBps: ruleRates.map((r) => Math.round(Number(r || '0') * 100)),
          monthlyCapPoints: ruleCap ? Number(ruleCap) : undefined
        }
      });
      setMsg('اتحفظت قاعدة العمولة.');
      commissions.reload();
    } catch (err) {
      setErr(err instanceof ApiClientError ? err.message : 'فشل حفظ القاعدة');
    }
  }

  async function accrue() {
    setMsg('');
    setErr('');
    try {
      const r = await api<{ scanned: number; written: number }>('/api/admin/commissions', {
        method: 'POST',
        json: { action: 'accrue', hours: 168 }
      });
      setMsg(`اتفحص ${r.scanned} حركة نقاط، واتكتب ${r.written} سطر عمولة.`);
      commissions.reload();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'فشل التشغيل');
    }
  }

  async function sendReply() {
    setReplyMsg('');
    try {
      await api('/api/admin/partners/messages', { method: 'POST', json: { partnerId: msgPartner, body: replyBody.trim() } });
      setReplyBody('');
      inbox.reload();
    } catch (e) {
      setReplyMsg(e instanceof ApiClientError ? e.message : 'تعذّر إرسال الرد');
    }
  }

  async function approve() {
    if (selected.length === 0) return;
    setMsg('');
    setErr('');
    try {
      const r = await api<{ paid: number; requested: number; note: string | null }>('/api/admin/commissions', {
        method: 'POST',
        json: { action: 'approve', ids: selected }
      });
      setMsg(`اتعتمد ${r.paid} من ${r.requested} عمولة واتحوّلت لنقاط الشركاء.${r.note ? ` ${r.note}` : ''}`);
      setSelected([]);
      commissions.reload();
      partners.reload();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'فشل الاعتماد');
    }
  }

  async function reverse(id: string) {
    setMsg('');
    setErr('');
    try {
      await api('/api/admin/commissions', { method: 'POST', json: { action: 'reverse', id, reason: 'إلغاء من الإدارة' } });
      commissions.reload();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'فشل الإلغاء');
    }
  }

  const totals = partners.data?.totals;

  return (
    <div className="space-y-4">
      <AdminHeading
        title="الشركاء والوكلاء"
        subtitle="شبكة الشركاء وعمولاتها بالنقاط. كل عمولة بتتعتمد هنا قبل ما تتحوّل لنقاط الشريك."
      />

      {totals && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: 'شركاء نشطين', value: pts(totals.active) },
            { label: 'طلبات جديدة', value: pts(totals.applied) },
            { label: 'مستحق', value: `${pts(totals.pendingPoints)} نقطة` },
            { label: 'مدفوع', value: `${pts(totals.approvedPoints)} نقطة` }
          ].map((s) => (
            <div key={s.label} className="panel p-3">
              <p className="text-[11px] text-white/50">{s.label}</p>
              <p className="mt-1 text-sm font-black text-white">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {msg && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</p>}
      {err && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{err}</p>}

      <div className="flex gap-2">
        {[
          { id: 'applications', label: `الطلبات (${partners.data?.applications.length ?? 0})` },
          { id: 'partners', label: 'الشركاء' },
          { id: 'commissions', label: 'العمولات' },
          {
            id: 'messages',
            label: `الرسائل (${(inbox.data?.threads ?? []).reduce((n, t) => n + (t.unread ?? 0), 0)})`
          }
        ].map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'btn-luxe h-8 px-3 text-xs' : 'btn btn-ghost h-8 px-3 text-xs'}
            onClick={() => setTab(t.id as typeof tab)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'applications' && (
        <Panel>
          <State
            loading={partners.loading}
            error={partners.error}
            empty={(partners.data?.applications ?? []).length === 0}
          />
          {(partners.data?.applications ?? []).length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-right text-xs">
                <thead>
                  <tr>
                    <Th>المتقدم</Th>
                    <Th>الملاحظة</Th>
                    <Th>كود الشريك</Th>
                    <Th>الاتفاقية</Th>
                    <Th>التاريخ</Th>
                    <Th>قرار</Th>
                  </tr>
                </thead>
                <tbody>
                  {(partners.data?.applications ?? []).map((a) => (
                    <tr key={a.id} className="border-t border-white/5">
                      <Td>
                        <span className="text-white/90">@{a.applicant.username}</span>
                        <span className="block text-[10px] text-white/40" dir="ltr">{a.applicant.email}</span>
                      </Td>
                      <Td>{a.note || '—'}</Td>
                      <Td><span dir="ltr">{a.parentCode || '—'}</span></Td>
                      <Td><span className="text-[10px] text-white/50">{a.termsVersion || '—'}</span></Td>
                      <Td>{new Date(a.createdAt).toLocaleDateString('ar-EG')}</Td>
                      <Td>
                        <div className="flex flex-wrap items-center gap-1">
                          <select
                            className="input h-7 px-1 text-[11px]"
                            value={level}
                            onChange={(e) => setLevel(e.target.value as typeof level)}
                            aria-label="مستوى الشريك عند القبول"
                          >
                            <option value="AGENT">وكيل</option>
                            <option value="MANAGER">مدير</option>
                            <option value="DIRECTOR">مدير شبكة</option>
                          </select>
                          <button className="btn-luxe h-7 px-2 text-[11px]" onClick={() => review(a.id, 'APPROVED')}>قبول</button>
                          <button className="btn btn-ghost h-7 px-2 text-[11px]" onClick={() => review(a.id, 'REJECTED')}>رفض</button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === 'partners' && (
        <div className="flex justify-end">
          <a className="btn btn-ghost h-7 px-2 text-[11px]" href="/api/admin/partners/report">
            تصدير CSV
          </a>
        </div>
      )}
      {tab === 'partners' && (
        <Panel>
          <State loading={partners.loading} error={partners.error} empty={partners.data?.items.length === 0} />
          {partners.data && partners.data.items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-right text-xs">
                <thead>
                  <tr>
                    <Th>الشريك</Th>
                    <Th>الكود</Th>
                    <Th>المستوى</Th>
                    <Th>الحالة</Th>
                    <Th>زيارات</Th>
                    <Th>مستحق</Th>
                    <Th>مدفوع</Th>
                    <Th>إجراء</Th>
                  </tr>
                </thead>
                <tbody>
                  {partners.data.items.map((p) => (
                    <tr key={p.id} className="border-t border-white/5">
                      <Td>
                        <span className="text-white/90">@{p.user.username}</span>
                        {p.note && <span className="block text-[10px] text-white/40">{p.note}</span>}
                      </Td>
                      <Td><span dir="ltr">{p.code}</span></Td>
                      <Td>{LEVEL_AR[p.level]}</Td>
                      <Td>
                        <Badge tone={p.status === 'ACTIVE' ? 'green' : p.status === 'APPLIED' ? 'amber' : 'red'}>
                          {STATUS_AR[p.status]}
                        </Badge>
                      </Td>
                      <Td>{pts(p.clicks)}</Td>
                      <Td>{pts(p.pendingPoints)}</Td>
                      <Td>{pts(p.approvedPoints)}</Td>
                      <Td>
                        <div className="flex flex-wrap gap-1">
                          {p.status !== 'ACTIVE' && (
                            <button className="btn-luxe h-7 px-2 text-[11px]" onClick={() => act(p.id, 'approve', p.level)}>
                              تفعيل
                            </button>
                          )}
                          {p.status === 'ACTIVE' && (
                            <button className="btn btn-ghost h-7 px-2 text-[11px]" onClick={() => act(p.id, 'suspend')}>
                              إيقاف
                            </button>
                          )}
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === 'messages' && (
        <>
          <Panel>
            <p className="text-sm font-bold text-white">محادثات الشركاء</p>
            {(inbox.data?.threads ?? []).length === 0 && <p className="mt-2 text-[11px] text-white/45">مفيش شركاء لسه.</p>}
            <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
              {(inbox.data?.threads ?? []).map((t) => (
                <li key={t.id}>
                  <button
                    className={
                      msgPartner === t.id
                        ? 'flex w-full items-center justify-between rounded-xl border border-gold-300/30 bg-gold-300/[0.06] px-3 py-1.5 text-[11px]'
                        : 'flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3 py-1.5 text-[11px]'
                    }
                    onClick={() => setMsgPartner(t.id)}
                  >
                    <span className="text-white/80">@{t.username}</span>
                    <span className="text-white/45">
                      {t.code}
                      {t.unread > 0 ? <span className="ml-1 text-gold-300">· {t.unread} جديد</span> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          {msgPartner && (
            <Panel>
              <p className="text-sm font-bold text-white">المحادثة</p>
              <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                {(inbox.data?.messages ?? []).length === 0 && (
                  <p className="text-[11px] text-white/45">مفيش رسائل في المحادثة دي.</p>
                )}
                {(inbox.data?.messages ?? []).map((m) => (
                  <div
                    key={m.id}
                    className={
                      m.from === 'DESK'
                        ? 'rounded-xl border border-gold-300/20 bg-gold-300/[0.06] px-3 py-2 text-[12px] text-white/80'
                        : 'rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-[12px] text-white/70'
                    }
                  >
                    <p className="text-[10px] text-white/40">{m.from === 'DESK' ? 'الإدارة' : 'الشريك'}</p>
                    <p className="mt-0.5 whitespace-pre-line">{m.body}</p>
                  </div>
                ))}
              </div>
              <textarea
                className="input mt-3 min-h-16 w-full text-[11px]"
                maxLength={1000}
                placeholder="ردك على الشريك (٥ حروف على الأقل)"
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
              />
              <button
                className="btn btn-luxe mt-2 h-8 px-3 text-[11px]"
                disabled={replyBody.trim().length < 5}
                onClick={sendReply}
              >
                ابعت الرد
              </button>
              {replyMsg && <p className="mt-1 text-[11px] text-red-300">{replyMsg}</p>}
            </Panel>
          )}
        </>
      )}

      {tab === 'commissions' && (
        <>
          <Panel>
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-white">اعتراضات مفتوحة ({commissions.data?.disputes.length ?? 0})</p>
              <input
                className="input h-8 w-40 text-[11px]"
                placeholder="ملاحظة القرار (اختياري)"
                value={disputeNote}
                onChange={(e) => setDisputeNote(e.target.value)}
                maxLength={200}
              />
            </div>
            {(commissions.data?.disputes.length ?? 0) === 0 && (
              <p className="mt-2 text-[11px] text-white/45">مفيش اعتراضات مفتوحة.</p>
            )}
            <ul className="mt-2 space-y-2">
              {(commissions.data?.disputes ?? []).map((d) => (
                <li key={d.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[12px]">
                  <p className="text-white/80">
                    @{d.entry.partner} · <span dir="ltr">{d.entry.partnerCode}</span> · مستوى {d.entry.level} ·{' '}
                    <span className="text-gold-300">{pts(d.entry.amountPoints)} نقطة</span> · {COMM_AR[d.entry.status]}
                  </p>
                  <p className="mt-1 text-white/55">{d.reason}</p>
                  <div className="mt-2 flex gap-1">
                    <button className="btn-luxe h-7 px-2 text-[11px]" onClick={() => resolveDisputeAction(d.id, 'RESOLVED')}>
                      قبول الاعتراض (إلغاء العمولة)
                    </button>
                    <button className="btn btn-ghost h-7 px-2 text-[11px]" onClick={() => resolveDisputeAction(d.id, 'REJECTED')}>
                      رفض الاعتراض
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <p className="text-sm font-bold text-white">قواعد عمولة خاصة</p>
            <p className="mt-1 text-[11px] text-white/45">
              نسب لكل مستوى بالنسبة المئوية، وسقف شهري اختياري. من غير قاعدة، الشريك على نسب البرنامج 10% / 3% / 1%.
            </p>
            {(commissions.data?.rules.length ?? 0) > 0 && (
              <ul className="mt-2 space-y-1">
                {(commissions.data?.rules ?? []).map((r) => (
                  <li key={r.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3 py-1.5 text-[11px]">
                    <span>
                      @{r.partner} <span dir="ltr" className="text-white/40">{r.partnerCode}</span>
                    </span>
                    <span className="text-white/70">
                      {(r.ratesBps.length ? r.ratesBps : []).map((b) => `${(b / 100).toFixed(0)}%`).join(' / ') || 'افتراضي'}
                      {r.monthlyCapPoints ? ` · سقف ${pts(r.monthlyCapPoints)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={saveRule}>
              <label className="text-[11px] text-white/50">
                الشريك
                <select
                  className="input mt-1 block h-8 text-[11px]"
                  value={rulePartnerId}
                  onChange={(e) => setRulePartnerId(e.target.value)}
                >
                  <option value="">اختار</option>
                  {(partners.data?.items ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      @{p.user.username} · {p.code}
                    </option>
                  ))}
                </select>
              </label>
              {[0, 1, 2].map((i) => (
                <label key={i} className="text-[11px] text-white/50">
                  مستوى {i + 1} %
                  <input
                    className="input mt-1 block h-8 w-16 text-[11px]"
                    type="number"
                    min={0}
                    max={50}
                    value={ruleRates[i]}
                    onChange={(e) => setRuleRates((prev) => prev.map((v, idx) => (idx === i ? e.target.value : v)))}
                  />
                </label>
              ))}
              <label className="text-[11px] text-white/50">
                سقف شهري (نقطة)
                <input
                  className="input mt-1 block h-8 w-24 text-[11px]"
                  type="number"
                  min={0}
                  value={ruleCap}
                  onChange={(e) => setRuleCap(e.target.value)}
                />
              </label>
              <button className="btn-luxe h-8 px-3 text-[11px]" disabled={!rulePartnerId}>
                احفظ القاعدة
              </button>
            </form>
          </Panel>

          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost h-8 px-3 text-xs" onClick={accrue}>احسب عمولات آخر ٧ أيام</button>
            <button className="btn btn-luxe h-8 px-3 text-xs" disabled={selected.length === 0} onClick={approve}>
              اعتمد المحدد ({selected.length})
            </button>
          </div>
          <Panel>
            <State loading={commissions.loading} error={commissions.error} empty={commissions.data?.items.length === 0} />
            {commissions.data && commissions.data.items.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-right text-xs">
                  <thead>
                    <tr>
                      <Th> </Th>
                      <Th>الشريك</Th>
                      <Th>المستوى</Th>
                      <Th>العضو</Th>
                      <Th>أساس</Th>
                      <Th>النسبة</Th>
                      <Th>العمولة</Th>
                      <Th>الحالة</Th>
                      <Th>إجراء</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {commissions.data.items.map((c) => (
                      <tr key={c.id} className="border-t border-white/5">
                        <Td>
                          {c.status === 'PENDING' && (
                            <input
                              type="checkbox"
                              checked={selected.includes(c.id)}
                              onChange={(e) =>
                                setSelected((s) => (e.target.checked ? [...s, c.id] : s.filter((x) => x !== c.id)))
                              }
                            />
                          )}
                        </Td>
                        <Td>@{c.partner}</Td>
                        <Td>{c.level}</Td>
                        <Td>@{c.source}</Td>
                        <Td>{pts(c.basisPoints)}</Td>
                        <Td>{(c.rateBps / 100).toFixed(0)}%</Td>
                        <Td>{pts(c.amountPoints)}</Td>
                        <Td>
                          <Badge tone={c.status === 'APPROVED' ? 'green' : c.status === 'PENDING' ? 'amber' : 'muted'}>
                            {COMM_AR[c.status]}
                          </Badge>
                        </Td>
                        <Td>
                          {c.status === 'PENDING' && (
                            <button className="btn btn-ghost h-7 px-2 text-[11px]" onClick={() => reverse(c.id)}>
                              إلغاء
                            </button>
                          )}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}

    </div>
  );
}
