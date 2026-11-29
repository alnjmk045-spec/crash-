'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type Order = {
  id: string;
  tier: string;
  months: number;
  amountCents: number;
  currency: string;
  method: string;
  status: string;
  reference: string | null;
  note: string | null;
  createdAt: string;
  user: { id: string; username: string; email: string };
};

export default function AdminOrdersPage() {
  const [items, setItems] = useState<Order[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState('AWAITING_REVIEW');

  function load() {
    api<{ items: Order[] }>(`/api/admin/orders?status=${filter}`)
      .then((d) => setItems(d.items))
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل الطلبات'));
  }

  useEffect(load, [filter]);

  async function decide(orderId: string, action: 'approve' | 'reject') {
    setBusy(orderId);
    setError('');
    try {
      await api('/api/admin/orders', { method: 'POST', json: { orderId, action } });
      load();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر تنفيذ الإجراء');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="py-6">
      <h1 className="heading">طلبات الدفع</h1>
      <p className="muted mt-1 text-sm">
        راجع رقم العملية في حساب فودافون كاش / إنستاباي قبل الموافقة. الموافقة بتفعّل الاشتراك فورًا.
      </p>

      <div className="mt-4 flex gap-2">
        {[
          { id: 'AWAITING_REVIEW', label: 'قيد المراجعة' },
          { id: 'PAID', label: 'مُفعّلة' },
          { id: 'REJECTED', label: 'مرفوضة' },
          { id: 'ALL', label: 'الكل' }
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              filter === f.id ? 'bg-gold-500/20 text-gold-200' : 'bg-white/5 text-white/50 hover:bg-white/10'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      {items.length === 0 ? (
        <div className="panel mt-5 p-8 text-center text-sm text-white/40">مفيش طلبات في القسم ده.</div>
      ) : (
        <div className="mt-5 space-y-3">
          {items.map((o) => (
            <div key={o.id} className="panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white">
                    @{o.user.username} <span className="text-white/30">·</span>{' '}
                    <span className="text-gold-300">{o.tier}</span>{' '}
                    <span className="text-white/40">{o.months} شهر</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/40" dir="ltr">{o.user.email}</p>
                  <p className="mt-2 text-xs text-white/60">
                    {o.method} · <span className="font-mono text-white/80" dir="ltr">{o.reference ?? '—'}</span>
                  </p>
                  {o.note && <p className="mt-1 text-[11px] text-white/40">ملاحظة: {o.note}</p>}
                  <p className="mt-1 text-[10px] text-white/25">{new Date(o.createdAt).toLocaleString('ar-EG')}</p>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <span className="text-lg font-extrabold text-white">{o.amountCents / 100} {o.currency}</span>
                  {o.status === 'AWAITING_REVIEW' && (
                    <div className="flex gap-2">
                      <button
                        disabled={busy === o.id}
                        onClick={() => decide(o.id, 'approve')}
                        className="rounded-xl bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
                      >
                        ✓ موافقة وتفعيل
                      </button>
                      <button
                        disabled={busy === o.id}
                        onClick={() => decide(o.id, 'reject')}
                        className="rounded-xl bg-red-500/15 px-4 py-2 text-xs font-bold text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                      >
                        ✕ رفض
                      </button>
                    </div>
                  )}
                  {o.status !== 'AWAITING_REVIEW' && (
                    <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] text-white/50">{o.status}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
