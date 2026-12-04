'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';

type Coupon = {
  id: string;
  business: string;
  title: string;
  description: string | null;
  discountText: string;
  url: string | null;
  endsAt: string | null;
  soldOut: boolean;
  claimed: boolean;
};

export default function CouponsPage() {
  const [items, setItems] = useState<Coupon[] | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api<{ coupons: Coupon[] }>('/api/coupons')
      .then((r) => setItems(r.coupons))
      .catch(() => setItems([]));
  }, []);

  async function reveal(id: string) {
    setBusy(id);
    setErr('');
    try {
      const r = await api<{ code: string }>(`/api/coupons/${id}/claim`, { method: 'POST' });
      setCodes((c) => ({ ...c, [id]: r.code }));
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر عرض الكود');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <header>
        <p className="eyebrow">كوبونات</p>
        <h1 className="display-lg mt-2 !text-2xl">كوبونات وخصومات</h1>
        <p className="lede mt-2">خصومات من متاجر وأصحاب أعمال. اعرض الكود واستخدمه عندهم.</p>
      </header>

      {err && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{err}</p>}
      {items === null && <div className="skeleton h-32" />}
      {items?.length === 0 && (
        <div className="panel p-8 text-center">
          <p className="text-sm text-white/60">مفيش كوبونات متاحة دلوقتي. تابعنا، بنضيف عروض جديدة.</p>
          <Link href="/" className="btn-outline mt-4 inline-block">الرئيسية</Link>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {(items ?? []).map((c) => (
          <div key={c.id} className="luxe-flat flex flex-col p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-white">{c.title}</p>
                <p className="mt-0.5 text-[11px] text-white/40">{c.business}</p>
              </div>
              <span className="shrink-0 rounded-full border border-gold-500/30 bg-gold-500/10 px-2.5 py-1 text-[11px] font-bold text-gold-200">
                {c.discountText}
              </span>
            </div>
            {c.description && <p className="mt-2 text-[11.5px] leading-relaxed text-white/50">{c.description}</p>}
            {c.endsAt && <p className="mt-2 text-[10.5px] text-white/30">ينتهي {new Date(c.endsAt).toLocaleDateString('ar-EG')}</p>}

            <div className="mt-auto pt-3">
              {codes[c.id] ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-jade-500/30 bg-jade-500/10 px-3 py-2">
                  <span className="font-mono text-sm font-bold text-jade-200" dir="ltr">{codes[c.id]}</span>
                  {c.url && (
                    <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-[11px] font-semibold text-gold-300">
                      للمتجر ←
                    </a>
                  )}
                </div>
              ) : c.soldOut ? (
                <p className="text-[11px] text-white/35">الكوبون خلص.</p>
              ) : (
                <button type="button" onClick={() => reveal(c.id)} disabled={busy === c.id} className="btn-luxe w-full text-xs">
                  {busy === c.id ? 'جارٍ…' : c.claimed ? 'اعرض الكود تاني' : 'اعرض الكود'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
