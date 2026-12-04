'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Product = { id: string; name: string; description: string | null; priceCents: number; currency: string; commissionPercent: number; active: boolean };
type Order = {
  id: string;
  product: string;
  user: string;
  email: string;
  priceCents: number;
  commissionCents: number;
  currency: string;
  status: string;
  note: string | null;
  reference: string | null;
  createdAt: string;
};
type Totals = { status: string; count: number; salesCents: number; commissionCents: number };

const input = 'h-10 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 text-sm text-white/90';
const egp = (cents: number) => `${(cents / 100).toLocaleString('ar-EG', { maximumFractionDigits: 2 })} جنيه`;

const STATUS_AR: Record<string, string> = {
  REQUESTED: 'طلب جديد',
  PAID: 'مدفوع',
  DELIVERED: 'اتسلّم',
  CANCELED: 'ملغي'
};

export default function AdminStore() {
  const { data, loading, error, reload } = useAdminData<{ products: Product[]; orders: Order[]; totals: Totals[] }>('/api/admin/store');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceEgp, setPriceEgp] = useState('');
  const [commissionPercent, setCommissionPercent] = useState('20');
  const [msg, setMsg] = useState('');

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      await api('/api/admin/store', { method: 'POST', json: { name, description, priceEgp, commissionPercent } });
      setName('');
      setDescription('');
      setPriceEgp('');
      setMsg('تم إضافة المنتج ✅');
      reload();
    } catch (e2) {
      setMsg(e2 instanceof ApiClientError ? e2.message : 'فشل الحفظ');
    }
  }

  async function toggle(id: string, active: boolean) {
    await api('/api/admin/store', { method: 'PATCH', json: { id, active } }).catch(() => null);
    reload();
  }

  async function move(id: string, status: string) {
    await api('/api/admin/store', { method: 'PUT', json: { id, status } }).catch(() => null);
    reload();
  }

  const open = (data?.orders ?? []).filter((o) => o.status === 'REQUESTED' || o.status === 'PAID');
  const paid = data?.totals.find((t) => t.status === 'PAID' || t.status === 'DELIVERED');

  return (
    <div className="space-y-4">
      <AdminHeading
        title="متجر الخدمات"
        subtitle="خدمات رقمية داخل المنصة. العضو بيطلب، بيدفع لك بره المنصة، وأنت بتعلّم الطلب مدفوع بعدين متسلّم. عمولة المنصة بتتسجل على كل طلب."
      />

      <Panel>
        <p className="mb-2 text-xs font-bold text-white/70">إضافة منتج</p>
        <form onSubmit={create} className="space-y-2">
          <input required className={input} placeholder="اسم الخدمة" value={name} onChange={(e) => setName(e.target.value)} />
          <input className={input} placeholder="وصف مختصر (اختياري)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <input required className={input} inputMode="decimal" placeholder="السعر بالجنيه" value={priceEgp} onChange={(e) => setPriceEgp(e.target.value)} />
            <input className={input} inputMode="numeric" placeholder="عمولة المنصة %" value={commissionPercent} onChange={(e) => setCommissionPercent(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-luxe h-10 w-full text-sm">إضافة</button>
          {msg && <p className="text-xs text-white/70">{msg}</p>}
        </form>
      </Panel>

      <Panel>
        <State loading={loading} error={error} empty={!data?.products.length} />
        {data && data.products.length > 0 && (
          <div className="space-y-2">
            {data.products.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] p-3 text-sm">
                <div>
                  <p className="font-bold text-white">{p.name}</p>
                  <p className="mt-0.5 text-[11px] text-white/50">
                    {egp(p.priceCents)} — عمولة {p.commissionPercent}% ({egp(Math.round((p.priceCents * p.commissionPercent) / 100))})
                  </p>
                </div>
                <button className="btn btn-ghost h-8 px-2 text-[11px]" onClick={() => toggle(p.id, !p.active)}>
                  {p.active ? 'إيقاف' : 'تفعيل'}
                </button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel>
        <p className="mb-2 text-xs font-bold text-white/70">الطلبات المفتوحة ({open.length})</p>
        {paid && (
          <p className="mb-2 text-[11px] text-white/50">
            إجمالي المدفوع: {egp(paid.salesCents)} — عمولة المنصة: {egp(paid.commissionCents)}
          </p>
        )}
        {open.length === 0 && <p className="text-xs text-white/50">مفيش طلبات مفتوحة.</p>}
        <div className="space-y-2">
          {open.map((o) => (
            <div key={o.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-white">{o.product} — {egp(o.priceCents)}</p>
                  <p className="mt-0.5 text-[11px] text-white/60">@{o.user} — {o.email}</p>
                  {o.note && <p className="mt-1 text-[11px] text-white/40">{o.note}</p>}
                  <p className="mt-1 text-[11px] text-gold-300">عمولة المنصة: {egp(o.commissionCents)}</p>
                </div>
                <span className="text-[11px] text-white/60">{STATUS_AR[o.status]}</span>
              </div>
              <div className="mt-2 flex gap-2">
                {o.status === 'REQUESTED' && (
                  <button className="btn btn-luxe h-8 px-3 text-[11px]" onClick={() => move(o.id, 'PAID')}>تم الدفع</button>
                )}
                {o.status === 'PAID' && (
                  <button className="btn btn-luxe h-8 px-3 text-[11px]" onClick={() => move(o.id, 'DELIVERED')}>تم التسليم</button>
                )}
                <button className="btn btn-ghost h-8 px-3 text-[11px]" onClick={() => move(o.id, 'CANCELED')}>إلغاء</button>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <p className="text-xs text-white/40">
        صفحة الأعضاء: <a href="/store" className="text-gold-300">/store</a>
      </p>
    </div>
  );
}
