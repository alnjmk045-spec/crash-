'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';

const PLANS = [
  {
    id: 'starter',
    name: 'نسخة أساسية',
    points: 100_000,
    tagline: 'منصتك باسمك في يومين',
    items: ['نسخة كاملة من المنصة', 'اسمك ولوجو وألوانك', 'صفحة هبوط خاصة', 'قسم ألعاب ومكافآت', 'تدريب فريقك']
  },
  {
    id: 'pro',
    name: 'نسخة احترافية',
    points: 250_000,
    tagline: 'الأكثر طلبًا',
    items: ['كل اللي في الأساسية', 'لوحة إدارة كاملة', 'نظام نقاط وشركاء', 'تقارير وتصدير', 'دعم فني لشهر'],
    highlight: true
  },
  {
    id: 'network',
    name: 'شبكة فروع',
    points: 500_000,
    tagline: 'لأصحاب أكتر من فرع',
    items: ['كل اللي في الاحترافية', 'أكتر من فرع بحساب منفصل', 'صلاحيات لكل فرع', 'تقارير موحدة', 'دعم فني ٣ شهور']
  }
];

const pts = (n: number) => n.toLocaleString('en-US');

export default function WhiteLabelPage() {
  const [form, setForm] = useState({
    brand: '',
    ownerName: '',
    phone: '',
    email: '',
    country: 'مصر',
    members: '',
    plan: 'pro',
    message: ''
  });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/white-label', { method: 'POST', json: form });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر إرسال الطلب');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-lg py-12 text-center">
        <p className="text-4xl">✅</p>
        <h1 className="heading mt-4">وصلنا طلبك</h1>
        <p className="muted mt-2 leading-relaxed">
          هنتواصل معاك على الرقم اللي كتبته خلال ٢٤ ساعة، ونبعتلك عرض تفصيلي وموعد تجربة حية.
        </p>
        <Link href="/" className="btn-outline mt-6 inline-block">رجوع للرئيسية</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <header>
        <p className="eyebrow">White Label</p>
        <h1 className="display-lg mt-2 !text-2xl">منصة فورتريس باسمك</h1>
        <p className="lede mt-2">
          نفس المنصة — ألعاب، مكافآت، نقاط، لوحة إدارة، برنامج شركاء — باسمك ولوجو وألوانك، جاهزة تشتغل من أول يوم.
        </p>
      </header>

      <div className="space-y-3">
        {PLANS.map((p) => (
          <div key={p.id} className={`luxe-flat p-5 ${p.highlight ? 'border-gold-400/40' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-white">{p.name}</p>
                <p className="mt-0.5 text-[11px] text-white/50">{p.tagline}</p>
              </div>
              <div className="text-left">
                <p className="text-sm font-black text-gold-300">{pts(p.points)} نقطة</p>
                <p className="text-[10px] text-white/35">الدفع بفلوس: قريبًا</p>
              </div>
            </div>
            <ul className="mt-3 space-y-1">
              {p.items.map((i) => (
                <li key={i} className="flex items-start gap-2 text-[12px] text-white/70">
                  <span className="text-emerald-400">✓</span>
                  <span>{i}</span>
                </li>
              ))}
            </ul>
            <button
              className="btn btn-ghost mt-3 h-9 w-full text-xs"
              onClick={() => {
                set('plan', p.id);
                document.getElementById('wl-form')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              اطلب {p.name}
            </button>
          </div>
        ))}
      </div>

      <div id="wl-form" className="luxe-flat space-y-3 p-5">
        <p className="text-sm font-bold text-white">اطلب عرض</p>
        <p className="text-xs text-white/60">
          الدفع حاليًا بالنقاط فقط. مسار الدفع بالجنيه جاي قريب، وأي اتفاق بيتوقّع قبل التشغيل.
        </p>
        <form className="space-y-3" onSubmit={submit}>
          <label className="block text-xs">
            <span className="muted">اسم البراند</span>
            <input className="input mt-1 h-10 w-full" required minLength={2} maxLength={80} value={form.brand} onChange={(e) => set('brand', e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs">
              <span className="muted">اسمك</span>
              <input className="input mt-1 h-10 w-full" required minLength={2} maxLength={80} value={form.ownerName} onChange={(e) => set('ownerName', e.target.value)} />
            </label>
            <label className="block text-xs">
              <span className="muted">رقم الموبايل</span>
              <input className="input mt-1 h-10 w-full" required minLength={6} maxLength={30} inputMode="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs">
              <span className="muted">الإيميل (اختياري)</span>
              <input className="input mt-1 h-10 w-full" type="email" maxLength={120} value={form.email} onChange={(e) => set('email', e.target.value)} />
            </label>
            <label className="block text-xs">
              <span className="muted">عدد الأعضاء عندك</span>
              <input className="input mt-1 h-10 w-full" maxLength={40} value={form.members} onChange={(e) => set('members', e.target.value)} />
            </label>
          </div>
          <label className="block text-xs">
            <span className="muted">الباقة</span>
            <select className="input mt-1 h-10 w-full" value={form.plan} onChange={(e) => set('plan', e.target.value)}>
              {PLANS.map((p) => (
                <option key={p.id} value={p.id}>{p.name} — {pts(p.points)} نقطة</option>
              ))}
              <option value="custom">محتاج حاجة مخصصة</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="muted">تفاصيل إضافية (اختياري)</span>
            <textarea className="input mt-1 min-h-20 w-full" maxLength={600} value={form.message} onChange={(e) => set('message', e.target.value)} />
          </label>
          {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
          <button className="btn btn-luxe h-10 w-full text-xs" disabled={busy}>
            {busy ? 'جارٍ الإرسال…' : 'ابعت الطلب'}
          </button>
        </form>
      </div>

      <p className="text-center text-[11px] text-white/40">
        النسخة بتبدأ تشتغل بعد توقيع الاتفاق وتأكيد الدفع. الدعم والتدريب جزء من الباقة.
      </p>
    </div>
  );
}
