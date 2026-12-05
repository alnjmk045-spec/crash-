'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';

type Product = { id: string; name: string; description: string | null; priceCents: number; currency: string };
type Order = { id: string; product: string; priceCents: number; discountCents: number; creditsUsed: number; currency: string; status: string; statusLabel: string; note: string | null; createdAt: string };

const egp = (cents: number, currency: string) =>
  `${(cents / 100).toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ${currency === 'EGP' ? 'جنيه' : currency}`;

export default function StorePage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  // Offerwall credits the member wants to put toward the next order.
  const [credits, setCredits] = useState('0');
  const [err, setErr] = useState('');

  function load() {
    api<{ products: Product[]; orders: Order[] }>('/api/store')
      .then((r) => {
        setProducts(r.products);
        setOrders(r.orders);
      })
      .catch(() => setProducts([]));
  }
  useEffect(load, []);

  async function request(p: Product) {
    setBusy(p.id);
    setErr('');
    setMsg('');
    try {
      await api('/api/store/orders', {
        method: 'POST',
        json: { productId: p.id, useCredits: Math.max(0, Number(credits) || 0) }
      });
      setMsg(`تم إرسال طلب "${p.name}". الإدارة هتتواصل معاك لتأكيد الدفع.`);
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر إرسال الطلب');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <header>
        <p className="eyebrow">متجر</p>
        <h1 className="display-lg mt-2 !text-2xl">خدمات المنصة</h1>
        <p className="lede mt-2">خدمات رقمية من فورتريس. تبعت طلب، والدفع بيتم مع الإدارة مباشرة — مش من داخل التطبيق.</p>
      </header>

      {/* The credits box only makes sense once there is something to order. */}
      {products && products.length > 0 && (
        <div className="panel flex flex-wrap items-center gap-3 p-4">
          <label className="text-xs">
            <span className="muted">رصيد العروض المستخدم في الطلب (اختياري)</span>
            <input
              className="input mt-1 h-9 w-32"
              inputMode="numeric"
              value={credits}
              onChange={(e) => setCredits(e.target.value.replace(/[^0-9]/g, ''))}
            />
          </label>
          <p className="muted max-w-[46%] text-xs leading-relaxed">
            رصيد العروض بيخصم من سعر الخدمة، وباقي المبلغ بيتدفع للإدارة. لو الرصيد أكبر من الحد المسموح، بنستخدم المسموح بس.
          </p>
        </div>
      )}

      {msg && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</p>}
      {err && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{err}</p>}
      {products === null && <div className="skeleton h-40" />}
      {products?.length === 0 && (
        <div className="panel p-8 text-center">
          <p className="text-sm text-white/60">مفيش خدمات متاحة دلوقتي.</p>
          <Link href="/" className="btn-outline mt-4 inline-block">الرئيسية</Link>
        </div>
      )}

      <div className="space-y-3">
        {(products ?? []).map((p) => (
          <div key={p.id} className="luxe-flat p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-white">{p.name}</p>
                {p.description && <p className="mt-1 text-xs text-white/60">{p.description}</p>}
              </div>
              <p className="shrink-0 text-sm font-black text-gold-300">{egp(p.priceCents, p.currency)}</p>
            </div>
            <button className="btn btn-luxe mt-3 h-9 w-full text-xs" disabled={busy === p.id} onClick={() => request(p)}>
              {busy === p.id ? 'جارٍ الإرسال…' : 'اطلب الخدمة'}
            </button>
          </div>
        ))}
      </div>

      {orders.length > 0 && (
        <div className="luxe-flat p-5">
          <p className="text-sm font-bold text-white">طلباتي</p>
          <ul className="mt-3 space-y-2">
            {orders.map((o) => (
              <li key={o.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-xs">
                <span className="text-white/80">
                  {o.product} — {egp(o.priceCents, o.currency)}
                </span>
                <span className="text-gold-300">{o.statusLabel}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-center text-xs text-white/40">
        الدفع بيتم مع الإدارة خارج التطبيق، والطلب بيتفعل بعد تأكيد الدفع.
      </p>
    </div>
  );
}
