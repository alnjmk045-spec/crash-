'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Coupon = {
  id: string;
  business: string;
  title: string;
  code: string;
  discountText: string;
  claims: number;
  maxClaims: number | null;
  active: boolean;
  endsAt: string | null;
};

const input = 'h-10 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 text-sm text-white/90';

export default function AdminCoupons() {
  const { data, loading, error, reload } = useAdminData<{ coupons: Coupon[] }>('/api/admin/coupons');
  const [form, setForm] = useState({ business: '', title: '', code: '', discountText: '', description: '', url: '', maxClaims: '' });
  const [msg, setMsg] = useState('');

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      await api('/api/admin/coupons', { method: 'POST', json: { ...form, maxClaims: form.maxClaims || undefined } });
      setForm({ business: '', title: '', code: '', discountText: '', description: '', url: '', maxClaims: '' });
      setMsg('تم إضافة الكوبون ✅');
      reload();
    } catch (e2) {
      setMsg(e2 instanceof ApiClientError ? e2.message : 'فشل الحفظ');
    }
  }

  async function toggle(id: string, active: boolean) {
    try {
      await api('/api/admin/coupons', { method: 'PATCH', json: { id, active } });
      reload();
    } catch {
      setMsg('فشل التحديث');
    }
  }

  return (
    <div className="space-y-4">
      <AdminHeading title="الكوبونات" subtitle="كوبونات من أصحاب الأعمال. الكود بيظهر للعضو بعد ما يضغط اعرض الكود." />
      <Panel>
        <form onSubmit={create} className="grid gap-2 sm:grid-cols-2">
          <input required className={input} placeholder="اسم النشاط" value={form.business} onChange={(e) => set('business', e.target.value)} />
          <input required className={input} placeholder="عنوان الكوبون" value={form.title} onChange={(e) => set('title', e.target.value)} />
          <input required className={input} placeholder="الكود" value={form.code} onChange={(e) => set('code', e.target.value)} dir="ltr" />
          <input required className={input} placeholder="الخصم (مثال: 20%)" value={form.discountText} onChange={(e) => set('discountText', e.target.value)} />
          <input className={input} placeholder="وصف (اختياري)" value={form.description} onChange={(e) => set('description', e.target.value)} />
          <input className={input} placeholder="لينك المتجر (اختياري)" value={form.url} onChange={(e) => set('url', e.target.value)} dir="ltr" />
          <input className={input} placeholder="حد أقصى للاستخدام (اختياري)" value={form.maxClaims} onChange={(e) => set('maxClaims', e.target.value)} dir="ltr" />
          <button type="submit" className="btn-luxe h-10">إضافة كوبون</button>
        </form>
        {msg && <p className="mt-2 text-xs text-gold-300">{msg}</p>}
      </Panel>
      <State loading={loading} error={error} empty={(data?.coupons ?? []).length === 0} />
      <div className="space-y-2">
        {(data?.coupons ?? []).map((c) => (
          <Panel key={c.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-white">{c.title} <Badge tone={c.active ? 'green' : 'red'}>{c.active ? 'شغال' : 'موقوف'}</Badge></p>
                <p className="text-[11px] text-white/45">{c.business} · <span dir="ltr" className="font-mono">{c.code}</span> · {c.discountText} · استخدام {c.claims}{c.maxClaims ? ` / ${c.maxClaims}` : ''}</p>
              </div>
              <button className="btn btn-ghost h-8 px-3 text-xs" onClick={() => toggle(c.id, !c.active)}>{c.active ? 'إيقاف' : 'تشغيل'}</button>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
