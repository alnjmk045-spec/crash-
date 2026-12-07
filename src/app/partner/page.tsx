'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import { PageHero } from '@/components/PageHero';
import { AGREEMENT_CLAUSES_AR } from '@/lib/partner/terms-text';

type Partner = { id: string; code: string; level: 'DIRECTOR' | 'MANAGER' | 'AGENT'; status: 'APPLIED' | 'ACTIVE' | 'SUSPENDED'; createdAt: string; note: string | null };

type Stats = { clicks: number; signups: number; members: number; pendingPoints: number; approvedPoints: number; reversedPoints: number };

type Commission = {
  id: string;
  level: number;
  basisPoints: number;
  rateBps: number;
  amountPoints: number;
  status: 'PENDING' | 'APPROVED' | 'REVERSED';
  createdAt: string;
};

type Payload = {
  partner: Partner | null;
  entitlements: { tier: string; partnerDepth: number; active: boolean } | null;
  canApply: boolean;
  signedIn?: boolean;
  stats?: Stats;
  commissions?: Commission[];
  downline?: { id: string; username: string; level: string; status: string; createdAt: string }[];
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

const LEVEL_AR: Record<string, string> = { DIRECTOR: 'مدير شبكة', MANAGER: 'مدير', AGENT: 'وكيل' };
const STATUS_AR: Record<string, string> = { APPLIED: 'طلب جديد', ACTIVE: 'نشط', SUSPENDED: 'موقوف' };
const COMM_STATUS_AR: Record<string, string> = { PENDING: 'مستحق', APPROVED: 'مدفوع', REVERSED: 'ملغي' };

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

  function load() {
    api<Payload>('/api/partner')
      .then(setData)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل بيانات الشراكة'));
  }

  useEffect(() => {
    setOrigin(window.location.origin);
    load();
  }, []);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/partner', { method: 'POST', json: { note, parentCode } });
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
        </div>
      )}

      {partner && partner.status === 'SUSPENDED' && (
        <div className="luxe-flat p-5">
          <p className="text-sm font-bold text-white">الحساب موقوف</p>
          <p className="mt-2 text-xs text-white/60">كلم الدعم لو في حاجة مش واضحة.</p>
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
            <p className="text-sm font-bold text-white">آخر العمولات</p>
            {(data?.commissions ?? []).length === 0 && <p className="mt-2 text-xs text-white/50">لسه مفيش عمولات. أول ما أعضاؤك يكسبوا نقاط، هتظهر هنا.</p>}
            <ul className="mt-3 space-y-2">
              {(data?.commissions ?? []).map((c) => (
                <li key={c.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-[12px]">
                  <span className="text-white/70">
                    مستوى {c.level} · {pts(c.amountPoints)} نقطة
                    <span className="ml-1 text-white/35">({(c.rateBps / 100).toFixed(0)}% من {pts(c.basisPoints)})</span>
                  </span>
                  <span className={c.status === 'APPROVED' ? 'text-emerald-300' : c.status === 'REVERSED' ? 'text-white/35' : 'text-gold-300'}>
                    {COMM_STATUS_AR[c.status]}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {(data?.downline ?? []).length > 0 && (
            <div className="luxe-flat p-5">
              <p className="text-sm font-bold text-white">شبكتي</p>
              <ul className="mt-3 space-y-2">
                {(data?.downline ?? []).map((d) => (
                  <li key={d.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-[12px]">
                    <span className="text-white/80">@{d.username}</span>
                    <span className="text-white/50">{LEVEL_AR[d.level] ?? d.level} · {STATUS_AR[d.status] ?? d.status}</span>
                  </li>
                ))}
              </ul>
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
