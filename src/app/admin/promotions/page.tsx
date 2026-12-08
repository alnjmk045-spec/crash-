'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, money, ago, ApiClientError } from '@/lib/client';

type Kind = 'FEATURED' | 'VERIFIED_BADGE' | 'UPLOAD_SLOTS' | 'BANNER_SLOT';
type PriceKind = 'POINTS' | 'CASH';

type Product = {
  id: string;
  kind: Kind;
  name: string;
  description: string | null;
  priceKind: PriceKind;
  pricePoints: number;
  priceCents: number;
  currency: string;
  durationDays: number;
  stock: number | null;
  active: boolean;
  sortOrder: number;
};

type Order = {
  id: string;
  kind: Kind;
  status: string;
  priceKind: PriceKind;
  pricePoints: number;
  priceCents: number;
  currency: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  user: { username: string };
  product: { name: string } | null;
};

const KIND_LABEL: Record<Kind, string> = {
  FEATURED: 'ظهور مميز (فيديو أو بروفايل)',
  VERIFIED_BADGE: 'شارة توثيق',
  UPLOAD_SLOTS: 'رفع إضافي',
  BANNER_SLOT: 'بانر في المنصة'
};

const EMPTY = {
  kind: 'FEATURED' as Kind,
  name: '',
  description: '',
  priceKind: 'POINTS' as PriceKind,
  pricePoints: 2000,
  priceCents: 0,
  durationDays: 7,
  stock: '' as string,
  active: true,
  sortOrder: 0
};

export default function AdminPromotions() {
  const { data, loading, error, reload } = useAdminData<{ products: Product[]; live: Order[]; recent: Order[] }>(
    '/api/admin/promotions'
  );
  const [form, setForm] = useState({ ...EMPTY });
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  function edit(p: Product) {
    setEditing(p.id);
    setForm({
      kind: p.kind,
      name: p.name,
      description: p.description ?? '',
      priceKind: p.priceKind,
      pricePoints: p.pricePoints,
      priceCents: p.priceCents,
      durationDays: p.durationDays,
      stock: p.stock === null ? '' : String(p.stock),
      active: p.active,
      sortOrder: p.sortOrder
    });
    setMsg(null);
  }

  function reset() {
    setEditing(null);
    setForm({ ...EMPTY });
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await api(`/api/admin/promotions${editing ? '/' + editing : ''}`, {
        method: 'POST',
        json: {
          ...form,
          description: form.description.trim() || null,
          stock: form.stock.trim() === '' ? null : Number(form.stock)
        }
      });
      setMsg(editing ? 'تم تحديث العرض.' : 'تم إنشاء العرض.');
      reset();
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    } finally {
      setBusy(false);
    }
  }

  function priceOf(p: { priceKind: PriceKind; pricePoints: number; priceCents: number; currency: string }) {
    return p.priceKind === 'POINTS' ? `${p.pricePoints.toLocaleString('en-US')} نقطة` : money(p.priceCents, p.currency);
  }

  return (
    <div className="space-y-5">
      <AdminHeading
        title="ترويج — العروض"
        subtitle="المنتجات اللي الأعضاء بيشتروها بالنقاط، والمدة والتوفر، وكل ظهور شغّال دلوقتي"
      />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}
      <State loading={loading} error={error} />

      <Panel>
        <h2 className="mb-3 text-sm font-bold text-white">{editing ? 'تعديل عرض' : 'عرض جديد'}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-white/60">
            النوع
            <select className="input mt-1" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Kind })}>
              {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-white/60">
            الاسم
            <input className="input mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="text-xs text-white/60 sm:col-span-2">
            الوصف
            <input
              className="input mt-1"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>
          <label className="text-xs text-white/60">
            طريقة الدفع
            <select
              className="input mt-1"
              value={form.priceKind}
              onChange={(e) => setForm({ ...form, priceKind: e.target.value as PriceKind })}
            >
              <option value="POINTS">نقاط</option>
              <option value="CASH">كاش (بعد طلب شحن معتمد)</option>
            </select>
          </label>
          {form.priceKind === 'POINTS' ? (
            <label className="text-xs text-white/60">
              السعر بالنقاط
              <input
                type="number"
                className="input mt-1"
                value={form.pricePoints}
                onChange={(e) => setForm({ ...form, pricePoints: Number(e.target.value) })}
              />
            </label>
          ) : (
            <label className="text-xs text-white/60">
              السعر بالجنيه
              <input
                type="number"
                className="input mt-1"
                value={form.priceCents / 100}
                onChange={(e) => setForm({ ...form, priceCents: Math.round(Number(e.target.value) * 100) })}
              />
            </label>
          )}
          <label className="text-xs text-white/60">
            المدة (أيام)
            <input
              type="number"
              className="input mt-1"
              value={form.durationDays}
              onChange={(e) => setForm({ ...form, durationDays: Number(e.target.value) })}
            />
          </label>
          <label className="text-xs text-white/60">
            المتاح (سيبه فاضي = بلا حد)
            <input
              type="number"
              className="input mt-1"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
          </label>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <button className="btn btn-gold h-9 px-4 text-xs" disabled={busy || form.name.trim().length < 2} onClick={save}>
            {busy ? 'جارٍ الحفظ…' : editing ? 'حفظ التعديل' : 'إنشاء العرض'}
          </button>
          {editing && (
            <button className="btn btn-ghost h-9 px-3 text-xs" onClick={reset}>
              إلغاء
            </button>
          )}
        </div>
      </Panel>

      <Panel>
        <h2 className="mb-3 text-sm font-bold text-white">الكتالوج</h2>
        {data && data.products.length === 0 ? (
          <p className="py-6 text-center text-xs text-white/45">
            مفيش عروض لسه. أول عرض تنشئه من الفورم فوق هو اللي الأعضاء هيشوفوه في صفحة ترويج.
          </p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[color:var(--line)]">
                <Th>العرض</Th>
                <Th>النوع</Th>
                <Th>السعر</Th>
                <Th>المدة</Th>
                <Th>المتاح</Th>
                <Th>الحالة</Th>
                <Th>إجراء</Th>
              </tr>
            </thead>
            <tbody>
              {(data?.products ?? []).map((p) => (
                <tr key={p.id} className="border-b border-[color:var(--line)]/50">
                  <Td>{p.name}</Td>
                  <Td className="text-xs">{KIND_LABEL[p.kind]}</Td>
                  <Td>{priceOf(p)}</Td>
                  <Td>{p.durationDays} يوم</Td>
                  <Td>{p.stock === null ? 'بلا حد' : p.stock}</Td>
                  <Td>
                    <Badge tone={p.active ? 'green' : 'muted'}>{p.active ? 'معروض' : 'متوقف'}</Badge>
                  </Td>
                  <Td>
                    <button className="btn btn-ghost h-7 px-2 text-xs" onClick={() => edit(p)}>
                      تعديل
                    </button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel>
        <h2 className="mb-3 text-sm font-bold text-white">الظهور الشغّال دلوقتي</h2>
        {data && data.live.length === 0 ? (
          <p className="py-6 text-center text-xs text-white/45">مفيش ظهور شغّال. أي عرض بيشتريه عضو هيظهر هنا لحد ما مدته تخلص.</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[color:var(--line)]">
                <Th>العضو</Th>
                <Th>العرض</Th>
                <Th>النوع</Th>
                <Th>بدأ</Th>
                <Th>ينتهي</Th>
              </tr>
            </thead>
            <tbody>
              {(data?.live ?? []).map((o) => (
                <tr key={o.id} className="border-b border-[color:var(--line)]/50">
                  <Td>@{o.user.username}</Td>
                  <Td>{o.product?.name ?? '—'}</Td>
                  <Td className="text-xs">{KIND_LABEL[o.kind]}</Td>
                  <Td className="text-xs">{ago(o.startsAt)}</Td>
                  <Td className="text-xs">{new Date(o.endsAt).toLocaleString('ar-EG')}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel>
        <h2 className="mb-3 text-sm font-bold text-white">آخر الطلبات</h2>
        {data && data.recent.length === 0 ? (
          <p className="py-6 text-center text-xs text-white/45">مفيش طلبات ترويج بعد.</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[color:var(--line)]">
                <Th>العضو</Th>
                <Th>العرض</Th>
                <Th>السعر</Th>
                <Th>الحالة</Th>
                <Th>الطلب</Th>
              </tr>
            </thead>
            <tbody>
              {(data?.recent ?? []).map((o) => (
                <tr key={o.id} className="border-b border-[color:var(--line)]/50">
                  <Td>@{o.user.username}</Td>
                  <Td>{o.product?.name ?? '—'}</Td>
                  <Td>{priceOf(o)}</Td>
                  <Td>
                    <Badge tone={o.status === 'ACTIVE' ? 'green' : o.status === 'EXPIRED' ? 'muted' : 'amber'}>{o.status}</Badge>
                  </Td>
                  <Td className="text-xs">{ago(o.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}
