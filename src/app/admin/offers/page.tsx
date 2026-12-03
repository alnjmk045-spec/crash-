'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Offer = {
  id: string;
  titleAr: string;
  titleEn: string | null;
  description: string;
  perkAr: string;
  startsAt: string;
  endsAt: string;
  active: boolean;
};

type Payload = { offers: Offer[] };

const emptyForm = { titleAr: '', titleEn: '', description: '', perkAr: '', startsAt: '', endsAt: '' };

function toLocalInput(d: Date) {
  const p = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function AdminOffers() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/offers');
  const [form, setForm] = useState(() => {
    const now = new Date();
    const end = new Date(now.getTime() + 24 * 3600_000);
    return { ...emptyForm, startsAt: toLocalInput(now), endsAt: toLocalInput(end) };
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  function set(k: keyof typeof emptyForm, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function create() {
    setBusy(true);
    setMsg('');
    try {
      await api('/api/admin/offers', {
        method: 'POST',
        body: JSON.stringify({
          titleAr: form.titleAr,
          titleEn: form.titleEn || null,
          description: form.description,
          perkAr: form.perkAr,
          startsAt: new Date(form.startsAt).toISOString(),
          endsAt: new Date(form.endsAt).toISOString()
        })
      });
      setMsg('تم إنشاء العرض');
      setForm((f) => ({ ...f, titleAr: '', titleEn: '', description: '', perkAr: '' }));
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الإنشاء');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(o: Offer) {
    setBusy(true);
    setMsg('');
    try {
      await api('/api/admin/offers', { method: 'PATCH', body: JSON.stringify({ id: o.id, active: !o.active }) });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(false);
    }
  }

  const input = 'h-10 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 text-sm text-white/90';
  const now = Date.now();

  return (
    <div className="space-y-4">
      <AdminHeading title="العروض" subtitle="إنشاء وإدارة عروض صفحة العروض (محتوى ترويجي فقط، بلا مدفوعات)" />

      <Panel>
        <h2 className="mb-3 font-bold text-gold-100">عرض جديد</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input className={input} placeholder="العنوان بالعربي *" value={form.titleAr} onChange={(e) => set('titleAr', e.target.value)} />
          <input className={input} placeholder="العنوان بالإنجليزي (اختياري)" value={form.titleEn} onChange={(e) => set('titleEn', e.target.value)} />
          <input className={input} placeholder="الميزة (مثال: نقاط مضاعفة)" value={form.perkAr} onChange={(e) => set('perkAr', e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-white/40">
              يبدأ
              <input type="datetime-local" className={input} value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
            </label>
            <label className="text-[11px] text-white/40">
              ينتهي
              <input type="datetime-local" className={input} value={form.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
            </label>
          </div>
          <textarea
            className="min-h-20 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 py-2 text-sm text-white/90 sm:col-span-2"
            placeholder="الوصف"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </div>
        <div className="mt-3 flex items-center gap-3">
          <button className="btn-luxe h-10 px-5" disabled={busy || !form.titleAr.trim()} onClick={create}>
            إنشاء العرض
          </button>
          {msg ? <span className="text-xs text-gold-300">{msg}</span> : null}
        </div>
      </Panel>

      <Panel>
        <h2 className="mb-3 font-bold text-gold-100">العروض الحالية</h2>
        <State loading={loading} error={error} empty={!data?.offers.length} />
        <div className="space-y-2">
          {data?.offers.map((o) => {
            const liveNow = o.active && new Date(o.startsAt).getTime() <= now && new Date(o.endsAt).getTime() > now;
            const expired = new Date(o.endsAt).getTime() <= now;
            return (
              <div key={o.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-ink-900/40 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold text-white/90">{o.titleAr}</span>
                    {liveNow ? <Badge tone="gold">شغال</Badge> : expired ? <Badge>منتهي</Badge> : o.active ? <Badge>مجدول</Badge> : <Badge>موقوف</Badge>}
                  </div>
                  <p className="mt-0.5 text-[11px] text-white/40">
                    {new Date(o.startsAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })} ←{' '}
                    {new Date(o.endsAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                    {o.perkAr ? ` · ${o.perkAr}` : ''}
                  </p>
                </div>
                <button className="btn-ghost h-8 px-3 text-xs" disabled={busy} onClick={() => toggle(o)}>
                  {o.active ? 'إيقاف' : 'تفعيل'}
                </button>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
