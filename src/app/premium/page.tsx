'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type Plan = {
  tier: 'PRO' | 'ELITE';
  name: string;
  nameEn: string;
  priceEgp: number;
  yearlyEgp: number;
  badge: string;
  color: string;
  pointsMultiplier: number;
  perks: string[];
};

type Method = { id: string; label: string; labelEn: string; icon: string; instructions: string; payee: string | null };

type Order = {
  id: string;
  tier: string;
  months: number;
  amountCents: number;
  currency: string;
  method: string;
  status: string;
  createdAt: string;
};

type Payload = {
  signedIn?: boolean;
  plans: Plan[];
  methods: Method[];
  membership: { tier: string; active: boolean; endsAt: string | null; multiplier: number; badge: string | null };
  orders: Order[];
};

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  PENDING: { text: 'بانتظار الدفع', cls: 'bg-white/10 text-white/60' },
  AWAITING_REVIEW: { text: 'قيد المراجعة', cls: 'bg-amber-500/15 text-amber-300' },
  PAID: { text: 'مُفعّل ✓', cls: 'bg-emerald-500/15 text-emerald-300' },
  REJECTED: { text: 'مرفوض', cls: 'bg-red-500/15 text-red-300' },
  EXPIRED: { text: 'منتهي', cls: 'bg-white/10 text-white/40' }
};

export default function PremiumPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [months, setMonths] = useState(1);
  const [selected, setSelected] = useState<'PRO' | 'ELITE'>('PRO');
  const [method, setMethod] = useState('VODAFONE_CASH');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  function load() {
    api<Payload>('/api/membership')
      .then(setData)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل الباقات'));
  }

  useEffect(load, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/api/membership', { method: 'POST', json: { tier: selected, months, method, reference } });
      setDone(true);
      setReference('');
      load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر إنشاء الطلب');
    } finally {
      setBusy(false);
    }
  }

  const plan = data?.plans.find((p) => p.tier === selected);
  const total = plan ? (months === 12 ? plan.yearlyEgp : plan.priceEgp * months) : 0;
  const activeMethod = data?.methods.find((m) => m.id === method);

  return (
    <div className="mx-auto max-w-4xl py-6">
      <h1 className="heading text-center">باقات FORTRESS</h1>
      <p className="muted mt-1 text-center text-sm">
        نقاط مضاعفة، بدون إعلانات، وشارة تميّز بجانب اسمك.
      </p>

      {data?.membership.active && (
        <div className="mt-5 rounded-2xl border border-gold-500/30 bg-gold-500/10 px-5 py-4 text-center">
          <p className="text-sm text-gold-200">
            {data.membership.badge} اشتراكك <strong>{data.membership.tier}</strong> نشط — نقاطك ×{data.membership.multiplier}
          </p>
          {data.membership.endsAt && (
            <p className="mt-1 text-xs text-white/50">
              ينتهي في {new Date(data.membership.endsAt).toLocaleDateString('ar-EG')}
            </p>
          )}
        </div>
      )}

      {error && <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {data?.plans.map((p) => {
          const isSel = selected === p.tier;
          return (
            <button
              key={p.tier}
              onClick={() => setSelected(p.tier)}
              className={`panel p-5 text-start transition ${
                isSel ? 'ring-2 ring-gold-400/70' : 'hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-lg font-extrabold" style={{ color: p.color }}>
                  {p.badge} {p.name}
                </span>
                <span className="text-[10px] tracking-widest text-white/30">{p.nameEn}</span>
              </div>
              <div className="mt-3 flex items-end gap-1">
                <span className="text-3xl font-extrabold text-white">{p.priceEgp}</span>
                <span className="pb-1 text-xs text-white/40">ج.م / شهر</span>
              </div>
              <p className="mt-1 text-[11px] text-white/35">
                أو {p.yearlyEgp} ج.م للسنة (وفّر {p.priceEgp * 12 - p.yearlyEgp} ج.م)
              </p>
              <ul className="mt-4 space-y-2 text-xs text-white/65">
                {p.perks.map((perk) => (
                  <li key={perk} className="flex gap-2">
                    <span style={{ color: p.color }}>✓</span>
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      {done && (
        <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-200">
          ✓ تم إرسال طلبك. هيتراجع ويتفعّل خلال دقائق — هتوصلك رسالة على تلجرام لو مربوط.
        </div>
      )}

      {data && data.signedIn === false && (
        <div className="panel mt-5 p-5 text-center">
          <h2 className="text-sm font-bold text-white">سجّل عشان تشترك</h2>
          <p className="muted mt-1 text-xs">الاشتراك بيتفعّل على حسابك. التسجيل مجاني وبياخد دقيقة.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <a href="/register?next=/premium" className="btn-primary px-7">إنشاء حساب مجاني</a>
            <a href="/login?next=/premium" className="btn btn-ghost">عندي حساب</a>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="panel mt-5 p-5" hidden={data?.signedIn === false}>
        <h2 className="text-sm font-bold text-white">إتمام الاشتراك</h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">المدة</label>
            <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="input">
              <option value={1}>شهر واحد</option>
              <option value={3}>3 شهور</option>
              <option value={6}>6 شهور</option>
              <option value={12}>سنة كاملة (خصم)</option>
            </select>
          </div>
          <div>
            <label className="label">طريقة الدفع</label>
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="input">
              {data?.methods.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.icon} {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeMethod && (
          <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-white/55">
            <p>{activeMethod.instructions}</p>
            {activeMethod.payee ? (
              <p className="mt-2 text-sm text-white/85">
                <span className="muted">الجهة: </span>
                <span className="select-all font-bold gold-text" dir="ltr">{activeMethod.payee}</span>
              </p>
            ) : (
              <p className="mt-2 text-amber-300/80">
                لم تُضبط بيانات الدفع بعد — ارسل طلبك وسيتواصل معك الدعم.
              </p>
            )}
          </div>
        )}

        <div className="mt-4">
          <label className="label">رقم العملية / المرجع</label>
          <input
            required
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className="input"
            placeholder="مثال: 1234567890"
            dir="ltr"
            maxLength={80}
          />
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
          <div>
            <p className="text-[11px] text-white/40">الإجمالي</p>
            <p className="text-2xl font-extrabold text-gold-300">{total} ج.م</p>
          </div>
          <button disabled={busy} className="btn-primary px-7">
            {busy ? 'جارٍ الإرسال…' : 'أرسل طلب التفعيل'}
          </button>
        </div>
      </form>

      {data && data.orders.length > 0 && (
        <div className="panel mt-5 p-5">
          <h2 className="text-sm font-bold text-white">طلباتي</h2>
          <ul className="mt-3 divide-y divide-white/5">
            {data.orders.map((o) => {
              const s = STATUS_LABEL[o.status] ?? { text: o.status, cls: 'bg-white/10 text-white/50' };
              return (
                <li key={o.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <span className="font-semibold text-white">{o.tier}</span>
                    <span className="text-white/40"> · {o.months} شهر · {o.amountCents / 100} ج.م</span>
                    <p className="mt-0.5 text-[10px] text-white/30">
                      {new Date(o.createdAt).toLocaleDateString('ar-EG')}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${s.cls}`}>{s.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
