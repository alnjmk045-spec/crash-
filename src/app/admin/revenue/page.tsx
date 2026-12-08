'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type Payload = {
  revenue: { allTimeCents: number; allTimeOrders: number; thisMonthCents: number; thisMonthOrders: number; last30Cents: number };
  memberships: { active: number; byTier: { tier: string; count: number; valueCents: number }[] };
  queue: { pendingOrders: number };
  creators: {
    owed: { currency: string; cents: number }[];
    paid: { currency: string; cents: number }[];
    payoutsRequested: { currency: string; cents: number }[];
  };
  ads: { spentCents: number };
  chart: { date: string; cents: number }[];
  topBuyers: { userId: string; username: string; displayName: string | null; avatarUrl: string | null; spentCents: number; orders: number }[];
};

function egp(cents: number) {
  return (cents / 100).toLocaleString('en-US', { maximumFractionDigits: 0 });
}

/**
 * Creator money comes in more than one currency, so each currency is shown with
 * its own figure. Nothing is added across currencies: that number would be false.
 */
function moneyByCurrency(rows: { currency: string; cents: number }[]): { value: string; mixed: boolean } {
  if (rows.length === 0) return { value: `${egp(0)} ج.م`, mixed: false };
  const label = (c: string) => (c === 'EGP' ? 'ج.م' : c);
  return {
    value: rows.map((r) => `${egp(r.cents)} ${label(r.currency)}`).join(' · '),
    mixed: rows.length > 1
  };
}

export default function AdminRevenuePage() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Payload>('/api/admin/revenue')
      .then(setData)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل الإيرادات'));
  }, []);

  const max = data ? Math.max(1, ...data.chart.map((c) => c.cents)) : 1;

  return (
    <div className="py-6">
      <h1 className="heading">الإيرادات</h1>
      <p className="muted mt-1 text-sm">الدخل الفعلي من الاشتراكات، والمستحقات للمبدعين، والطلبات المعلّقة.</p>

      {error && <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      {!data ? (
        <div className="panel mt-6 h-48 animate-pulse" />
      ) : (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card label="إجمالي الإيرادات" value={`${egp(data.revenue.allTimeCents)} ج.م`} sub={`${data.revenue.allTimeOrders} طلب`} accent />
            <Card label="إيرادات الشهر" value={`${egp(data.revenue.thisMonthCents)} ج.م`} sub={`${data.revenue.thisMonthOrders} طلب`} />
            <Card label="آخر 30 يوم" value={`${egp(data.revenue.last30Cents)} ج.م`} />
            <Card label="مشتركون نشطون" value={String(data.memberships.active)} sub={data.memberships.byTier.map((t) => `${t.tier}: ${t.count}`).join(' · ') || '—'} />
          </div>

          {data.queue.pendingOrders > 0 && (
            <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-5 py-4">
              <p className="text-sm text-amber-200">
                ⏳ عندك <strong>{data.queue.pendingOrders}</strong> طلب دفع مستني مراجعتك.
              </p>
              <a href="/admin/orders" className="mt-2 inline-block text-xs font-bold text-amber-300 underline">
                افتح طلبات الدفع →
              </a>
            </div>
          )}

          <div className="panel mt-4 p-5">
            <h2 className="text-sm font-bold text-white">الإيرادات — آخر 14 يوم</h2>
            <div className="mt-4 flex h-32 items-end gap-1">
              {data.chart.map((c) => (
                <div key={c.date} className="group relative flex-1">
                  <div
                    className="w-full rounded-t bg-gradient-to-t from-gold-600/60 to-gold-300"
                    style={{ height: `${Math.max(3, (c.cents / max) * 120)}px` }}
                  />
                  <div className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-black px-2 py-1 text-[10px] text-white group-hover:block">
                    {egp(c.cents)} ج.م
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-white/30">
              <span>{data.chart[0]?.date.slice(5)}</span>
              <span>{data.chart[data.chart.length - 1]?.date.slice(5)}</span>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Card
              label="مستحقات المبدعين"
              value={moneyByCurrency(data.creators.owed).value}
              sub={moneyByCurrency(data.creators.owed).mixed ? 'عملات مختلفة — لا تُجمع في رقم واحد' : 'بانتظار الاعتماد'}
            />
            <Card
              label="مدفوع للمبدعين"
              value={moneyByCurrency(data.creators.paid).value}
              sub={moneyByCurrency(data.creators.paid).mixed ? 'عملات مختلفة — لا تُجمع في رقم واحد' : undefined}
            />
            <Card
              label="طلبات صرف معلّقة"
              value={moneyByCurrency(data.creators.payoutsRequested).value}
              sub={moneyByCurrency(data.creators.payoutsRequested).mixed ? 'عملات مختلفة — لا تُجمع في رقم واحد' : undefined}
            />
          </div>

          <div className="panel mt-4 p-5">
            <h2 className="text-sm font-bold text-white">أكبر المشترين</h2>
            {data.topBuyers.length === 0 ? (
              <p className="mt-3 text-xs text-white/40">لسه مفيش اشتراكات مدفوعة.</p>
            ) : (
              <ul className="mt-3 divide-y divide-white/5">
                {data.topBuyers.map((b, i) => (
                  <li key={b.userId} className="flex items-center gap-3 py-2.5">
                    <span className="w-5 text-xs text-white/30">{i + 1}</span>
                    {b.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={b.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white/60">
                        {(b.displayName ?? b.username).slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{b.displayName ?? b.username}</p>
                      <p className="truncate text-[10px] text-white/35" dir="ltr">@{b.username}</p>
                    </div>
                    <div className="text-end">
                      <p className="text-xs font-bold text-gold-300">{egp(b.spentCents)} ج.م</p>
                      <p className="text-[10px] text-white/30">{b.orders} طلب</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Card({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="panel p-4">
      <p className="text-[11px] text-white/40">{label}</p>
      <p className={`mt-1 text-xl font-extrabold ${accent ? 'text-gold-300' : 'text-white'}`}>{value}</p>
      {sub && <p className="mt-0.5 text-[10px] text-white/30">{sub}</p>}
    </div>
  );
}
