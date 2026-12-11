'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import { PageHero } from '@/components/PageHero';
import { ConfirmButton } from '@/components/ConfirmButton';
import { AGREEMENT_CLAUSES_AR, AGREEMENT_VERSION } from '@/lib/partner/terms-text';

type Partner = { id: string; code: string; level: 'DIRECTOR' | 'MANAGER' | 'AGENT'; status: 'APPLIED' | 'ACTIVE' | 'SUSPENDED' | 'WITHDRAWN'; createdAt: string; note: string | null };

type Stats = {
  clicks: number;
  signups: number;
  members: number;
  activeMembers: number;
  pendingPoints: number;
  approvedPoints: number;
  reversedPoints: number;
};

type NetworkNode = {
  id: string;
  username: string;
  level: string;
  status: string;
  createdAt: string;
  children: NetworkNode[];
  stats?: { clicks: number; signups: number; pendingPoints: number; paidPoints: number } | null;
};

type Commission = {
  id: string;
  level: number;
  basisPoints: number;
  rateBps: number;
  amountPoints: number;
  status: 'PENDING' | 'APPROVED' | 'REVERSED';
  createdAt: string;
};

type ThreadMessage = { id: string; from: 'PARTNER' | 'DESK'; body: string; createdAt: string };

type Payload = {
  partner: Partner | null;
  entitlements: { tier: string; partnerDepth: number; active: boolean } | null;
  canApply: boolean;
  signedIn?: boolean;
  stats?: Stats;
  commissions?: Commission[];
  downline?: { id: string; username: string; level: string; status: string; createdAt: string }[];
  network?: NetworkNode[];
  powers?: {
    level: string;
    status: string;
    createLevels: string[];
    suspendChildren: boolean;
    viewChildStats: boolean;
    depth: number;
    acceptedAgreement: boolean;
  } | null;
  needsAgreement?: boolean;
  application?: {
    id: string;
    status: 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
    note: string | null;
    parentCode: string | null;
    termsVersion: string | null;
    decisionNote: string | null;
    createdAt: string;
    reviewedAt: string | null;
  } | null;
};

const LEVEL_AR: Record<string, string> = {
  DIRECTOR: 'مدير شبكة',
  MANAGER: 'مدير',
  AGENT: 'وكيل',
  MASTER_AGENT: 'ماستر إيجنت',
  SENIOR_AGENT: 'سينيور إيجنت',
  SUB_AGENT: 'وكيل فرعي',
  PARTNER_MANAGER: 'مدير شركاء'
};
const STATUS_AR: Record<string, string> = { APPLIED: 'طلب جديد', ACTIVE: 'نشط', SUSPENDED: 'موقوف', WITHDRAWN: 'منسحب' };
const COMM_STATUS_AR: Record<string, string> = { PENDING: 'مستحق', APPROVED: 'مدفوع', REVERSED: 'ملغي' };

const SUPPORT_STATUS_AR: Record<string, string> = {
  OPEN: 'مفتوح',
  REVIEW: 'قيد المراجعة',
  RESOLVED: 'محلول',
  CLOSED: 'مغلق'
};

const SUPPORT_CATS_FALLBACK = [
  { id: 'account', ar: 'الحساب' },
  { id: 'commissions', ar: 'العمولات' },
  { id: 'payout', ar: 'استلام العمولة' },
  { id: 'technical', ar: 'تقني' },
  { id: 'other', ar: 'أخرى' }
];

const pts = (n: number) => n.toLocaleString('en-US');

export default function PartnerPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [note, setNote] = useState('');
  const [parentCode, setParentCode] = useState('');
  const [origin, setOrigin] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const [support, setSupport] = useState<{ subject: string; category: string; status: string } | null>(null);
  const [supportCats, setSupportCats] = useState<{ id: string; ar: string }[]>([]);
  const [supSubject, setSupSubject] = useState('');
  const [supCategory, setSupCategory] = useState('account');
  const [supBody, setSupBody] = useState('');
  const [supMsg, setSupMsg] = useState('');
  const [supBusy, setSupBusy] = useState(false);
  const [daily, setDaily] = useState<{ date: string; clicks: number; signups: number; commissionPoints: number }[]>([]);
  const [codes, setCodes] = useState<{ id: string; code: string; label: string | null; active: boolean; clicks: number }[]>([]);
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [codeMsg, setCodeMsg] = useState('');
  const [disputingId, setDisputingId] = useState('');
  const [disputeReason, setDisputeReason] = useState('');
  const [disputed, setDisputed] = useState<string[]>([]);
  const [disputeMsg, setDisputeMsg] = useState('');
  const [agentUser, setAgentUser] = useState('');
  const [agentLevel, setAgentLevel] = useState('');
  const [agentNote, setAgentNote] = useState('');
  const [agentMsg, setAgentMsg] = useState('');
  const [agentBusy, setAgentBusy] = useState(false);
  const [agreeBusy, setAgreeBusy] = useState(false);
  const [thread, setThread] = useState<ThreadMessage[]>([]);
  const [msgBody, setMsgBody] = useState('');
  const [msgBusy, setMsgBusy] = useState(false);
  const [msgError, setMsgError] = useState('');

  async function submitDispute(entryId: string) {
    setDisputeMsg('');
    try {
      await api('/api/partner/commissions', { method: 'POST', json: { entryId, reason: disputeReason.trim() } });
      setDisputed((prev) => [...prev, entryId]);
      setDisputingId('');
      setDisputeReason('');
      setDisputeMsg('اتقدّم اعتراضك، وهيتراجع من الإدارة.');
    } catch (e) {
      setDisputeMsg(e instanceof ApiClientError ? e.message : 'تعذّر إرسال الاعتراض');
    }
  }

  /** Clause 9: stop my own participation. Inline two-step, never window.confirm. */
  async function stopMine() {
    setError('');
    setMsg('');
    try {
      await api('/api/partner', { method: 'POST', json: { action: 'stopParticipation' } });
      setMsg('اتوقفت مشاركتك. اللي كسبته قبل كده محفوظ.');
      load();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر إيقاف المشاركة');
    }
  }

  async function acceptTerms() {
    setAgreeBusy(true);
    setError('');
    try {
      await api('/api/partner', { method: 'POST', json: { action: 'acceptAgreement', agreed: true } });
      load();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر تسجيل الموافقة');
    } finally {
      setAgreeBusy(false);
    }
  }

  async function createAgent() {
    setAgentBusy(true);
    setAgentMsg('');
    try {
      const res = await api<{ username: string }>('/api/partner/agents', {
        method: 'POST',
        json: { action: 'create', username: agentUser.trim(), level: agentLevel, note: agentNote.trim() || undefined }
      });
      setAgentMsg(`اتعمل طلب انضمام لـ @${res.username} — محتاج موافقته على الاتفاقية وموافقة الإدارة.`);
      setAgentUser('');
      setAgentNote('');
      load();
    } catch (e) {
      setAgentMsg(e instanceof ApiClientError ? e.message : 'تعذّر إنشاء الوكيل');
    } finally {
      setAgentBusy(false);
    }
  }

  async function toggleChild(id: string, status: 'SUSPENDED' | 'ACTIVE') {
    setAgentMsg('');
    try {
      await api('/api/partner/agents', { method: 'POST', json: { action: 'status', id, status } });
      setAgentMsg(status === 'SUSPENDED' ? 'اتوقف الوكيل.' : 'اتفعّل الوكيل.');
      load();
    } catch (e) {
      setAgentMsg(e instanceof ApiClientError ? e.message : 'تعذّر تغيير حالة الوكيل');
    }
  }

  function loadThread() {
    api<{ messages: ThreadMessage[] }>('/api/partner/messages')
      .then((r) => setThread(r.messages ?? []))
      .catch(() => setThread([]));
  }

  async function openSupportRequest() {
    setSupBusy(true);
    setSupMsg('');
    try {
      const r = await api<{ support: { subject: string; category: string; status: string }; reused: boolean }>(
        '/api/partner/support',
        { method: 'POST', json: { subject: supSubject.trim(), category: supCategory, body: supBody.trim() } }
      );
      setSupport(r.support);
      loadThread();
      setSupSubject('');
      setSupBody('');
      setSupMsg(
        r.reused
          ? 'المحادثة اللي بينك وبين الإدارة مفتوحة بالفعل، فطلبك اتسجل فيها بدل ما يفتح محادثة تانية. الرد هيجي هناك.'
          : 'اتفتح طلبك، والرد هيجي في المحادثة اللي فوق.'
      );
    } catch (e) {
      setSupMsg(e instanceof ApiClientError ? e.message : 'تعذّر فتح الطلب');
    } finally {
      setSupBusy(false);
    }
  }

  async function sendMessage() {
    setMsgBusy(true);
    setMsgError('');
    try {
      await api('/api/partner/messages', { method: 'POST', json: { body: msgBody.trim() } });
      setMsgBody('');
      loadThread();
    } catch (e) {
      setMsgError(e instanceof ApiClientError ? e.message : 'تعذّر إرسال الرسالة');
    } finally {
      setMsgBusy(false);
    }
  }

  function load() {
    api<Payload>('/api/partner')
      .then(setData)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل بيانات الشراكة'));
  }

  useEffect(() => {
    api<{ support: { subject: string; category: string; status: string } | null; categories: { id: string; ar: string }[] }>(
      '/api/partner/support'
    )
      .then((r) => {
        setSupport(r.support);
        setSupportCats(r.categories ?? []);
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    load();
  }, []);

  const partnerId = data?.partner?.id;
  const partnerActive = data?.partner?.status === 'ACTIVE';

  useEffect(() => {
    if (!partnerId) return;
    loadThread();
  }, [partnerId]);

  useEffect(() => {
    if (!partnerId || !partnerActive) return;
    api<{ series: typeof daily }>(`/api/partner/stats?days=${range}`)
      .then((r) => setDaily(r.series ?? []))
      .catch(() => setDaily([]));
  }, [partnerId, partnerActive, range]);

  useEffect(() => {
    if (!partnerId || !partnerActive) return;
    api<{ items: typeof codes }>('/api/partner/codes')
      .then((r) => setCodes(r.items ?? []))
      .catch(() => setCodes([]));
  }, [partnerId, partnerActive]);

  async function addCode(e: React.FormEvent) {
    e.preventDefault();
    setCodeMsg('');
    try {
      const row = await api<{ code: string }>('/api/partner/codes', { method: 'POST', json: { code: newCode, label: newLabel } });
      setCodeMsg(`الكود ${row.code} جاهز.`);
      setNewCode('');
      setNewLabel('');
      const r = await api<{ items: typeof codes }>('/api/partner/codes');
      setCodes(r.items ?? []);
    } catch (err) {
      setCodeMsg(err instanceof ApiClientError ? err.message : 'تعذّر إنشاء الكود');
    }
  }

  async function stopCode(id: string) {
    setCodeMsg('');
    try {
      await api('/api/partner/codes', { method: 'DELETE', json: { id } });
      setCodes((prev) => prev.map((c) => (c.id === id ? { ...c, active: false } : c)));
    } catch (err) {
      setCodeMsg(err instanceof ApiClientError ? err.message : 'تعذّر إيقاف الكود');
    }
  }

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/partner', { method: 'POST', json: { note, parentCode, termsVersion: AGREEMENT_VERSION, agreed: true } });
      setMsg('وصلنا طلبك. الإدارة بتراجع الطلبات وبتفعّل الحساب.');
      load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر إرسال الطلب');
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMsg('اتنسخ ✓');
    } catch {
      setMsg(text);
    }
  }

  const partner = data?.partner ?? null;
  const link = partner && origin ? `${origin}/r/${partner.code}` : '';
  const stats = data?.stats;

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <PageHero kicker="برنامج الشركاء" title="اكسب من كل عضو بتجيبه" sub="رابط واحد بيجيب أعضاء، وأنت بتاخد نسبة من نقاط كل عضو في شبكتك — لحد تلات مستويات." />

      <div className="grid grid-cols-3 gap-2">
        {[
          { level: 'المستوى 1', rate: '10%' },
          { level: 'المستوى 2', rate: '3%' },
          { level: 'المستوى 3', rate: '1%' }
        ].map((r) => (
          <div key={r.level} className="luxe-flat p-3 text-center">
            <p className="text-lg font-black text-gold-300">{r.rate}</p>
            <p className="mt-1 text-[11px] text-white/60">{r.level}</p>
          </div>
        ))}
      </div>

      {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
      {msg && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</p>}
      {data === null && !error && <div className="skeleton h-40" />}

      {data && data.signedIn === false && (
        <div className="luxe-flat space-y-3 p-5">
          <p className="text-sm font-bold text-white">سجّل دخول وابدأ</p>
          <p className="text-xs leading-relaxed text-white/60">
            البرنامج مجاني للأعضاء. سجّل دخولك وبعدها ابعت طلب الشراكة من نفس الصفحة.
          </p>
          <Link href="/login" className="btn btn-luxe block h-10 w-full text-center text-xs leading-10">
            تسجيل الدخول
          </Link>
        </div>
      )}

      {data?.application && (data.application.status === 'SUBMITTED' || data.application.status === 'UNDER_REVIEW') && (
        <div className="luxe-flat p-5">
          <p className="text-sm font-bold text-white">طلبك تحت المراجعة</p>
          <p className="mt-2 text-xs leading-relaxed text-white/60">
            وصلنا طلبك واتسجل على اتفاقية الشراكة {data.application.termsVersion}. أول ما الإدارة تقرر، الحالة هتتغير هنا.
          </p>
        </div>
      )}

      {data?.application?.status === 'REJECTED' && (
        <div className="luxe-flat p-5">
          <p className="text-sm font-bold text-white">الطلب اترفض</p>
          {data.application.decisionNote && <p className="mt-2 text-xs leading-relaxed text-white/60">{data.application.decisionNote}</p>}
          <p className="mt-2 text-xs leading-relaxed text-white/60">تقدر تبعت طلب جديد لو الظروف اتغيرت.</p>
        </div>
      )}

      {data && data.signedIn !== false && !partner && data.canApply !== false && (
        <div className="luxe-flat space-y-3 p-5">
          <p className="text-sm font-bold text-white">تقدّم للبرنامج</p>
          <p className="text-xs leading-relaxed text-white/60">
            الشراكة مجانية. بتاخد رابط خاص بيك، وكل عضو يسجّل منه بيتحسب لك. العمولة بتتحسب بالنقاط من أرباح الأعضاء
            وبتتعتمد من الإدارة قبل ما تتحوّل لرصيدك.
          </p>
          <form className="space-y-3" onSubmit={apply}>
            <label className="block text-xs">
              <span className="muted">عندك شريك كبير؟ اكتب كوده (اختياري)</span>
              <input className="input mt-1 h-10 w-full" value={parentCode} onChange={(e) => setParentCode(e.target.value.toUpperCase())} maxLength={40} />
            </label>
            <label className="block text-xs">
              <span className="muted">عايز تقولنا حاجة عن جمهورك؟ (اختياري)</span>
              <textarea className="input mt-1 min-h-20 w-full" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
            </label>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[11px] font-bold text-white/80">اتفاقية الشراكة</p>
              <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-white/60">
                {AGREEMENT_CLAUSES_AR.map((clause, i) => (
                  <li key={i} className="flex gap-1.5">
                    <span className="text-gold-300/70">{i + 1}.</span>
                    <span>{clause}</span>
                  </li>
                ))}
              </ul>
              <label className="mt-3 flex items-start gap-2 text-[11px] text-white/70">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5" />
                <span>قريت الاتفاقية وموافق عليها.</span>
              </label>
            </div>
            <button className="btn btn-luxe h-10 w-full text-xs" disabled={busy || !agreed}>
              {busy ? 'جارٍ الإرسال…' : 'ابعت الطلب'}
            </button>
            <p className="text-[11px] text-white/40">محتاج حساب على المنصة. <Link href="/login" className="text-gold-300">دخول</Link></p>
          </form>
        </div>
      )}

      {partner && partner.status === 'APPLIED' && (
        <div className="luxe-flat p-5">
          <p className="text-sm font-bold text-white">طلبك قيد المراجعة</p>
          <p className="mt-2 text-xs text-white/60">
            كودك جاهز: <span dir="ltr" className="font-bold text-gold-300">{partner.code}</span>. أول ما الإدارة تفعّل الحساب،
            رابطك وإحصائياتك هتظهر هنا.
          </p>
          {data?.needsAgreement && (
            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[11px] font-bold text-white/80">مطلوب موافقتك على اتفاقية الشراكة</p>
              <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto text-[11px] leading-relaxed text-white/60">
                {AGREEMENT_CLAUSES_AR.map((clause, i) => (
                  <li key={i} className="flex gap-1.5">
                    <span className="text-gold-300/70">{i + 1}.</span>
                    <span>{clause}</span>
                  </li>
                ))}
              </ul>
              <button className="btn btn-luxe mt-3 h-9 w-full text-[11px]" disabled={agreeBusy} onClick={acceptTerms}>
                {agreeBusy ? 'جارٍ التسجيل…' : 'أوافق على الاتفاقية'}
              </button>
            </div>
          )}
        </div>
      )}

      {partner && partner.status === 'SUSPENDED' && (
        <div className="luxe-flat p-5">
          <p className="text-sm font-bold text-white">الحساب موقوف</p>
          <p className="mt-2 text-xs text-white/60">كلم الدعم لو في حاجة مش واضحة.</p>
        </div>
      )}

      {partner && partner.status === 'WITHDRAWN' && (
        <div className="luxe-flat p-5">
          <p className="text-sm font-bold text-white">مشاركتك متوقفة</p>
          <p className="mt-2 text-xs leading-relaxed text-white/60">
            أوقفت مشاركتك بنفسك. مفيش عمولة جديدة بتتحسب من دلوقتي، وكل اللي كسبته قبل كده محفوظ، والعمولة المستحقة بتتعتمد زي العادة.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-white/60">لو حابب ترجع للبرنامج، كلم الدعم.</p>
        </div>
      )}

      {partner && partner.status === 'ACTIVE' && (
        <div className="luxe-flat p-5">
          <p className="text-sm font-bold text-white">إيقاف المشاركة</p>
          <p className="mt-1 text-xs leading-relaxed text-white/60">
            تقدر توقف مشاركتك في أي وقت. اللي كسبته قبل كده بيفضل محفوظ، والعمولة المستحقة بتتعتمد زي العادة.
          </p>
          <div className="mt-3">
            <ConfirmButton
              label="أوقف مشاركتي"
              question="متأكد؟"
              confirmLabel="أيوه، أوقف"
              className="btn btn-ghost h-9 w-full text-xs"
              onConfirm={stopMine}
            />
          </div>
        </div>
      )}

      {partner && partner.status === 'ACTIVE' && (
        <>
          <div className="luxe-flat p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-white">رابطك</p>
              <span className="rounded-full border border-gold-400/30 px-2 py-0.5 text-[11px] text-gold-300">
                {LEVEL_AR[partner.level]} · {STATUS_AR[partner.status]}
              </span>
            </div>
            <p dir="ltr" className="mt-2 break-all rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[12px] text-white/80">
              {link}
            </p>
            <div className="mt-2 flex gap-2">
              <button className="btn btn-luxe h-9 flex-1 text-xs" onClick={() => copy(link)}>انسخ الرابط</button>
              <button className="btn btn-ghost h-9 flex-1 text-xs" onClick={() => copy(partner.code)}>انسخ الكود</button>
            </div>
          </div>

          {stats && (
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'زيارات', value: pts(stats.clicks) },
                { label: 'تسجيلات', value: pts(stats.signups) },
                { label: 'أعضاء نشطين', value: `${pts(stats.activeMembers)} من ${pts(stats.members)}` },
                { label: 'مستحق', value: `${pts(stats.pendingPoints)} نقطة` },
                { label: 'مدفوع', value: `${pts(stats.approvedPoints)} نقطة` }
              ].map((s) => (
                <div key={s.label} className="luxe-flat p-3">
                  <p className="text-[11px] text-white/50">{s.label}</p>
                  <p className="mt-1 text-base font-black text-white">{s.value}</p>
                </div>
              ))}
            </div>
          )}

          <div className="luxe-flat p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-white">أرقامك يوم بيوم</p>
              <div className="flex gap-1">
                {([7, 30, 90] as const).map((d) => (
                  <button
                    key={d}
                    className={range === d ? 'btn-luxe h-7 px-2 text-[11px]' : 'btn btn-ghost h-7 px-2 text-[11px]'}
                    onClick={() => setRange(d)}
                  >
                    {d} يوم
                  </button>
                ))}
              </div>
            </div>
            {(() => {
              const max = Math.max(1, ...daily.map((d) => d.clicks));
              const totals = daily.reduce(
                (acc, d) => ({
                  clicks: acc.clicks + d.clicks,
                  signups: acc.signups + d.signups,
                  points: acc.points + d.commissionPoints
                }),
                { clicks: 0, signups: 0, points: 0 }
              );
              return (
                <>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <p className="text-base font-black text-white">{pts(totals.clicks)}</p>
                      <p className="text-[10px] text-white/45">زيارات</p>
                    </div>
                    <div>
                      <p className="text-base font-black text-white">{pts(totals.signups)}</p>
                      <p className="text-[10px] text-white/45">تسجيلات</p>
                    </div>
                    <div>
                      <p className="text-base font-black text-gold-300">{pts(totals.points)}</p>
                      <p className="text-[10px] text-white/45">نقاط عمولة</p>
                    </div>
                  </div>
                  <div className="mt-3 flex h-20 items-end gap-[3px]" dir="ltr" aria-label="زيارات يومية">
                    {daily.map((d) => (
                      <div
                        key={d.date}
                        title={`${d.date}: ${d.clicks}`}
                        className="flex-1 rounded-t bg-gold-400/70"
                        style={{ height: `${Math.max(2, Math.round((d.clicks / max) * 100))}%` }}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-[10px] text-white/35">
                    {daily[0]?.date ?? ''} — {daily[daily.length - 1]?.date ?? ''}
                  </p>
                </>
              );
            })()}
          </div>

          <div className="luxe-flat p-5">
            <p className="text-sm font-bold text-white">أكواد دعوة خاصة</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/50">
              كود زيادة تحت حسابك، لكل قناة كود. لو كود اتسرّب، وقفه من غير ما رابطك الأساسي يتغير.
            </p>
            {codes.length > 0 && (
              <ul className="mt-3 space-y-2">
                {codes.map((c) => (
                  <li key={c.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-[12px]">
                    <span>
                      <span dir="ltr" className="font-bold text-gold-300">{c.code}</span>
                      {c.label && <span className="ml-2 text-white/45">{c.label}</span>}
                      <span className="ml-2 text-white/35">{pts(c.clicks)} زيارة</span>
                    </span>
                    {c.active ? (
                      <button className="btn btn-ghost h-7 px-2 text-[11px]" onClick={() => stopCode(c.id)}>إيقاف</button>
                    ) : (
                      <span className="text-[11px] text-white/35">موقوف</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <form className="mt-3 space-y-2" onSubmit={addCode}>
              <div className="flex gap-2">
                <input
                  className="input h-9 flex-1 text-[12px]"
                  dir="ltr"
                  placeholder="KEMO-TIKTOK"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  maxLength={16}
                />
                <input
                  className="input h-9 flex-1 text-[12px]"
                  placeholder="اسم القناة (اختياري)"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  maxLength={60}
                />
              </div>
              <button className="btn btn-luxe h-9 w-full text-[11px]" disabled={newCode.trim().length < 4}>
                اعمل كود
              </button>
            </form>
            {codeMsg && <p className="mt-2 text-[11px] text-gold-300">{codeMsg}</p>}
          </div>

          <div className="luxe-flat p-5">
            <p className="text-sm font-bold text-white">آخر العمولات</p>
            {(data?.commissions ?? []).length === 0 && <p className="mt-2 text-xs text-white/50">لسه مفيش عمولات. أول ما أعضاؤك يكسبوا نقاط، هتظهر هنا.</p>}
            <ul className="mt-3 space-y-2">
              {(data?.commissions ?? []).map((c) => (
                <li key={c.id} className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-[12px]">
                  <div className="flex items-center justify-between">
                    <span className="text-white/70">
                      مستوى {c.level} · {pts(c.amountPoints)} نقطة
                      <span className="ml-1 text-white/35">({(c.rateBps / 100).toFixed(0)}% من {pts(c.basisPoints)})</span>
                    </span>
                    <span className={c.status === 'APPROVED' ? 'text-emerald-300' : c.status === 'REVERSED' ? 'text-white/35' : 'text-gold-300'}>
                      {COMM_STATUS_AR[c.status]}
                    </span>
                  </div>
                  {c.status === 'PENDING' &&
                    (disputed.includes(c.id) ? (
                      <p className="mt-1 text-[11px] text-gold-300">اعتراضك تحت المراجعة.</p>
                    ) : disputingId === c.id ? (
                      <div className="mt-2">
                        <textarea
                          className="input min-h-[64px] w-full text-[11px]"
                          maxLength={500}
                          placeholder="اكتب سبب الاعتراض (5 حروف على الأقل)"
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value)}
                        />
                        <div className="mt-1 flex gap-1">
                          <button
                            className="btn btn-luxe h-7 px-2 text-[11px]"
                            disabled={disputeReason.trim().length < 5}
                            onClick={() => submitDispute(c.id)}
                          >
                            ابعت
                          </button>
                          <button
                            className="btn btn-ghost h-7 px-2 text-[11px]"
                            onClick={() => {
                              setDisputingId('');
                              setDisputeReason('');
                            }}
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        className="mt-1 text-[11px] text-white/45 underline"
                        onClick={() => {
                          setDisputingId(c.id);
                          setDisputeReason('');
                          setDisputeMsg('');
                        }}
                      >
                        اعترض على العمولة
                      </button>
                    ))}
                </li>
              ))}
            </ul>
            {disputeMsg && <p className="mt-2 text-[11px] text-gold-300">{disputeMsg}</p>}
          </div>

          <div className="luxe-flat p-5">
            <p className="text-sm font-bold text-white">المستحقات</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2">
                <p className="text-[10px] text-white/45">مستحق</p>
                <p className="text-sm font-bold text-gold-300">{pts(data?.stats?.pendingPoints ?? 0)}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2">
                <p className="text-[10px] text-white/45">مدفوع</p>
                <p className="text-sm font-bold text-emerald-300">{pts(data?.stats?.approvedPoints ?? 0)}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2">
                <p className="text-[10px] text-white/45">ملغي</p>
                <p className="text-sm font-bold text-white/50">{pts(data?.stats?.reversedPoints ?? 0)}</p>
              </div>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-white/40">
              النقاط المستحقة بتتحوّل لرصيدك بعد اعتماد الإدارة، وبتتصرف من صفحة المحفظة زي أي نقاط تانية.
            </p>
          </div>

          <div className="luxe-flat p-5">
            <p className="text-sm font-bold text-white">الرسائل مع الإدارة</p>
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
              {thread.length === 0 && <p className="text-[11px] text-white/45">مفيش رسائل لسه. لو محتاج حاجة، اكتب هنا.</p>}
              {thread.map((m) => (
                <div
                  key={m.id}
                  className={
                    m.from === 'DESK'
                      ? 'rounded-xl border border-gold-300/20 bg-gold-300/[0.06] px-3 py-2 text-[12px] text-white/80'
                      : 'rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-[12px] text-white/70'
                  }
                >
                  <p className="text-[10px] text-white/40">{m.from === 'DESK' ? 'الإدارة' : 'أنت'}</p>
                  <p className="mt-0.5 whitespace-pre-line">{m.body}</p>
                </div>
              ))}
            </div>
            <textarea
              className="input mt-3 min-h-16 w-full text-[11px]"
              maxLength={1000}
              placeholder="اكتب رسالتك للإدارة (5 حروف على الأقل)"
              value={msgBody}
              onChange={(e) => setMsgBody(e.target.value)}
            />
            <button
              className="btn btn-luxe mt-2 h-9 w-full text-[11px]"
              disabled={msgBusy || msgBody.trim().length < 5}
              onClick={sendMessage}
            >
              {msgBusy ? 'جارٍ الإرسال…' : 'ابعت'}
            </button>
            {msgError && <p className="mt-1 text-[11px] text-red-300">{msgError}</p>}

            <div className="mt-4 border-t border-white/10 pt-3">
              <p className="text-[11px] font-bold text-white/80">طلب دعم</p>
              {support ? (
                <p className="mt-1 text-[10px] text-white/50">
                  طلبك الحالي: «{support.subject}» · {SUPPORT_STATUS_AR[support.status] ?? support.status}
                </p>
              ) : (
                <p className="mt-1 text-[10px] text-white/45">افتح طلب بموضوع ونوع، والرد هيجي في نفس المحادثة دي.</p>
              )}
              <input
                className="input mt-2 h-9 w-full text-[11px]"
                maxLength={120}
                placeholder="موضوع الطلب"
                value={supSubject}
                onChange={(e) => setSupSubject(e.target.value)}
              />
              <select
                className="input mt-2 h-9 w-full text-[11px]"
                value={supCategory}
                onChange={(e) => setSupCategory(e.target.value)}
              >
                {(supportCats.length ? supportCats : SUPPORT_CATS_FALLBACK).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.ar}
                  </option>
                ))}
              </select>
              <textarea
                className="input mt-2 min-h-14 w-full text-[11px]"
                maxLength={1000}
                placeholder="تفاصيل الطلب"
                value={supBody}
                onChange={(e) => setSupBody(e.target.value)}
              />
              <button
                className="btn btn-luxe mt-2 h-9 w-full text-[11px]"
                disabled={supBusy || supSubject.trim().length < 4 || supBody.trim().length < 5}
                onClick={openSupportRequest}
              >
                {supBusy ? 'جارٍ الإرسال…' : 'افتح الطلب'}
              </button>
              {supMsg && <p className="mt-1 text-[11px] text-gold-200">{supMsg}</p>}
            </div>
          </div>

          {(data?.downline ?? []).length > 0 && (
            <div className="luxe-flat p-5">
              <p className="text-sm font-bold text-white">شبكتي</p>
              <ul className="mt-3 space-y-2">
                {(data?.network ?? []).map((d) => (
                  <li key={d.id} className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-white/80">@{d.username}</span>
                      <span className="text-white/50">
                        {LEVEL_AR[d.level] ?? d.level} · {STATUS_AR[d.status] ?? d.status}
                      </span>
                    </div>
                    {data?.powers?.viewChildStats && (
                      <p className="mt-1 text-[10px] text-white/40">
                        {d.stats
                          ? `${pts(d.stats.clicks)} زيارة · ${pts(d.stats.signups)} تسجيل · ${pts(
                              d.stats.pendingPoints + d.stats.paidPoints
                            )} نقطة`
                          : 'لسه مفيش أرقام'}
                      </p>
                    )}
                    {data?.powers?.suspendChildren && (
                      <button
                        className="mt-1 text-[11px] text-white/45 underline"
                        onClick={() => toggleChild(d.id, d.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED')}
                      >
                        {d.status === 'SUSPENDED' ? 'فعّل الوكيل' : 'وقف الوكيل'}
                      </button>
                    )}
                    {d.children.length > 0 && (
                      <ul className="mt-2 space-y-1 border-r border-white/10 pr-2">
                        {d.children.map((c) => (
                          <li key={c.id} className="flex items-center justify-between text-[11px] text-white/55">
                            <span>@{c.username}</span>
                            <span>
                              {LEVEL_AR[c.level] ?? c.level} · {STATUS_AR[c.status] ?? c.status}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
                {(data?.network ?? []).length === 0 && (
                  <li className="text-[11px] text-white/45">لسه مفيش وكلاء تحتك.</li>
                )}
              </ul>

              {(data?.powers?.createLevels ?? []).length > 0 && (
                <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <p className="text-[11px] font-bold text-white/80">ضيف وكيل تحتك</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input
                      className="input h-9 flex-1 text-[11px]"
                      placeholder="اسم المستخدم"
                      value={agentUser}
                      onChange={(e) => setAgentUser(e.target.value)}
                    />
                    <select className="input h-9 text-[11px]" value={agentLevel} onChange={(e) => setAgentLevel(e.target.value)}>
                      <option value="">المستوى</option>
                      {(data?.powers?.createLevels ?? []).map((l) => (
                        <option key={l} value={l}>
                          {LEVEL_AR[l] ?? l}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    className="input mt-2 h-9 w-full text-[11px]"
                    placeholder="ملاحظة (اختياري)"
                    value={agentNote}
                    maxLength={300}
                    onChange={(e) => setAgentNote(e.target.value)}
                  />
                  <button
                    className="btn btn-luxe mt-2 h-9 w-full text-[11px]"
                    disabled={agentBusy || agentUser.trim().length < 3 || !agentLevel}
                    onClick={createAgent}
                  >
                    {agentBusy ? 'جارٍ الإنشاء…' : 'ابعت طلب الانضمام'}
                  </button>
                  <p className="mt-1 text-[10px] leading-relaxed text-white/40">
                    الوكيل بيتعمل بحالة «طلب جديد»: مفيش تفعيل ولا أرباح قبل موافقته على الاتفاقية وموافقة الإدارة.
                  </p>
                </div>
              )}
              {agentMsg && <p className="mt-2 text-[11px] text-gold-300">{agentMsg}</p>}
            </div>
          )}

          <p className="text-center text-[11px] text-white/40">
            العمولة بتتحسب بالنقاط من أرباح الأعضاء، وبتتعتمد من الإدارة قبل ما تتحوّل لرصيدك.
          </p>
        </>
      )}
    </div>
  );
}
