'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';

const input = 'h-11 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 text-sm text-white/90';
const area = 'min-h-24 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 py-2 text-sm text-white/90';
const label = 'mb-1 block text-[11px] font-semibold text-white/50';

export default function AdvertisePage() {
  const [form, setForm] = useState({
    business: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    title: '',
    body: '',
    imageUrl: '',
    linkUrl: '',
    budgetEgp: '200',
    days: '7'
  });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/api/advertise', { method: 'POST', json: form });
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
          هنراجع الإعلان ونكلمك على الرقم اللي كتبته خلال ٢٤ ساعة. الدفع بيتم بعد الموافقة، والإعلان بيبدأ يظهر بعد تأكيد الدفع.
        </p>
        <Link href="/" className="btn-outline mt-6 inline-block">
          رجوع للرئيسية
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <header>
        <p className="eyebrow">لأصحاب الأعمال</p>
        <h1 className="display-lg mt-2 !text-2xl">اعلن على فورتريس</h1>
        <p className="lede mt-2">
          وصل لجمهور بيقضي وقت على المنصة كل يوم. املأ الطلب وهنراجعه ونكلمك، والإعلان بيظهر بعد تأكيد الدفع.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { t: 'إعلان ظاهر', b: 'بانر في الصفحة الرئيسية مع صورة وعنوان ولينك.' },
          { t: 'قياس حقيقي', b: 'بنعدّ المشاهدات والضغطات وبتشوفها في تقرير.' },
          { t: 'من غير حساب', b: 'مش محتاج تسجل. ابعت الطلب وهنكلمك.' }
        ].map((x) => (
          <div key={x.t} className="rounded-xl border border-white/[0.07] bg-ink-900/60 p-4">
            <p className="text-sm font-bold text-white">{x.t}</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-white/50">{x.b}</p>
          </div>
        ))}
      </div>

      <form onSubmit={submit} className="panel space-y-4 p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={label}>اسم النشاط / المتجر</label>
            <input required className={input} value={form.business} onChange={(e) => set('business', e.target.value)} maxLength={80} />
          </div>
          <div>
            <label className={label}>اسمك</label>
            <input required className={input} value={form.contactName} onChange={(e) => set('contactName', e.target.value)} maxLength={60} />
          </div>
          <div>
            <label className={label}>رقم التليفون / واتساب</label>
            <input required className={input} value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} dir="ltr" placeholder="01xxxxxxxxx" />
          </div>
          <div>
            <label className={label}>البريد (اختياري)</label>
            <input type="email" className={input} value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} dir="ltr" />
          </div>
        </div>

        <div>
          <label className={label}>عنوان الإعلان</label>
          <input required className={input} value={form.title} onChange={(e) => set('title', e.target.value)} maxLength={70} />
        </div>
        <div>
          <label className={label}>وصف قصير</label>
          <textarea required className={area} value={form.body} onChange={(e) => set('body', e.target.value)} maxLength={400} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={label}>لينك الصورة (اختياري)</label>
            <input className={input} value={form.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} dir="ltr" placeholder="https://" />
          </div>
          <div>
            <label className={label}>لينك الإعلان</label>
            <input required className={input} value={form.linkUrl} onChange={(e) => set('linkUrl', e.target.value)} dir="ltr" placeholder="https://" />
          </div>
          <div>
            <label className={label}>الميزانية (جنيه)</label>
            <input required type="number" min={50} className={input} value={form.budgetEgp} onChange={(e) => set('budgetEgp', e.target.value)} dir="ltr" />
          </div>
          <div>
            <label className={label}>المدة (أيام)</label>
            <input required type="number" min={1} max={90} className={input} value={form.days} onChange={(e) => set('days', e.target.value)} dir="ltr" />
          </div>
        </div>

        {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

        <button type="submit" disabled={busy} className="btn-luxe w-full">
          {busy ? 'جارٍ الإرسال…' : 'إرسال طلب الإعلان'}
        </button>
        <p className="text-center text-[11px] leading-relaxed text-white/35">
          الإعلانات المرفوضة: أي محتوى مخالف أو مضلل أو متعلق بالقمار بفلوس حقيقية. الدفع بيتم مباشرة مع إدارة المنصة.
        </p>
      </form>
    </div>
  );
}
