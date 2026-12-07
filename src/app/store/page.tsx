'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import { PageHero } from '@/components/PageHero';

type Product = { id: string; name: string; description: string | null; priceCents: number; currency: string };
type Order = { id: string; product: string; priceCents: number; discountCents: number; creditsUsed: number; currency: string; status: string; statusLabel: string; note: string | null; createdAt: string };

type CatalogItem = {
  id: string;
  code: string;
  kind: 'FRAME' | 'BADGE' | 'AVATAR' | 'TITLE' | 'VIP';
  nameAr: string;
  description: string | null;
  pricePoints: number;
  price: number;
  discountPoints: number;
  minTier: 'PRO' | 'ELITE' | null;
  vipDays: number;
  vipTier: string | null;
  emoji: string | null;
  gradient: string | null;
  owned: boolean;
  soldOut: boolean;
  stock: number | null;
  remaining: number | null;
  tierLocked: boolean;
};

type InventoryItem = CatalogItem & { pricePaid: number; acquiredAt: string; equipped: boolean };

type Entitlements = {
  tier: 'FREE' | 'PRO' | 'ELITE';
  active: boolean;
  multiplier: number;
  storeDiscountPct: number;
  vipStore: boolean;
  earlyAccess: boolean;
  prioritySupport: boolean;
};

type PointsPayload = {
  catalog: CatalogItem[];
  inventory: InventoryItem[];
  entitlements: Entitlements | null;
  balance: number;
  signedIn: boolean;
};

const egp = (cents: number, currency: string) =>
  `${(cents / 100).toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ${currency === 'EGP' ? 'جنيه' : currency}`;

const pts = (n: number) => n.toLocaleString('en-US');

const KIND_LABEL: Record<string, string> = {
  FRAME: 'إطار',
  AVATAR: 'صورة',
  VIP: 'باقة',
  BADGE: 'شارة',
  TITLE: 'لقب'
};

export default function StorePage() {
  const [tab, setTab] = useState<'points' | 'mine' | 'services'>('points');

  const [points, setPoints] = useState<PointsPayload | null>(null);
  const [pointsErr, setPointsErr] = useState('');

  const [products, setProducts] = useState<Product[] | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [credits, setCredits] = useState('0');

  function loadPoints() {
    api<PointsPayload>('/api/store/points')
      .then((r) => {
        setPoints(r);
        setPointsErr('');
      })
      .catch((e) => setPointsErr(e instanceof ApiClientError ? e.message : 'تعذّر تحميل المتجر'));
  }

  function loadServices() {
    api<{ products: Product[]; orders: Order[] }>('/api/store')
      .then((r) => {
        setProducts(r.products);
        setOrders(r.orders);
      })
      .catch(() => setProducts([]));
  }

  useEffect(() => {
    loadPoints();
    loadServices();
  }, []);

  async function buy(item: CatalogItem) {
    setBusy(item.code);
    setErr('');
    setMsg('');
    try {
      const res = await api<{ price: number; balance: number; vipEndsAt: string | null }>('/api/store/points', {
        method: 'POST',
        json: { code: item.code }
      });
      setMsg(
        item.kind === 'VIP'
          ? `اتفعّلت ${item.nameAr} — باقي رصيدك ${pts(res.balance)} نقطة.`
          : `اشتريت ${item.nameAr} بـ ${pts(res.price)} نقطة. تقدر تجهّزه من «متجري».`
      );
      loadPoints();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر إتمام الشراء');
    } finally {
      setBusy(null);
    }
  }

  async function equip(item: InventoryItem) {
    setBusy(item.code);
    setErr('');
    setMsg('');
    try {
      await api('/api/store/equip', { method: 'POST', json: { code: item.code } });
      setMsg(`${item.nameAr} اتجهّز.`);
      loadPoints();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر التجهيز');
    } finally {
      setBusy(null);
    }
  }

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
      loadServices();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر إرسال الطلب');
    } finally {
      setBusy(null);
    }
  }

  const catalog = points?.catalog ?? [];
  const inventory = points?.inventory ?? [];
  const ent = points?.entitlements;
  const equippedCount = useMemo(() => inventory.filter((i) => i.equipped).length, [inventory]);

  const servicesAvailable = (products?.length ?? 0) > 0;

  useEffect(() => {
    if (tab === 'services' && products && products.length === 0) setTab('points');
  }, [tab, products]);

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <PageHero
        kicker="متجر"
        title="متجر فورتريس"
        sub={
          servicesAvailable
            ? 'إطارات وصور وباقات VIP بالنقاط، وخدمات رقمية من الإدارة.'
            : 'إطارات وصور وباقات VIP بالنقاط.'
        }
      />

      {points?.signedIn && (
        <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="muted text-[11px]">رصيدك</p>
            <p className="text-xl font-black text-gold-300">{pts(points.balance)} نقطة</p>
          </div>
          <div className="text-left">
            <p className="muted text-[11px]">باقتك</p>
            <p className="text-sm font-bold text-white">
              {ent?.active ? `${ent.tier} · مضاعف ×${ent.multiplier}` : 'مجانية'}
            </p>
            {Boolean(ent?.storeDiscountPct) && (
              <p className="text-[11px] text-emerald-300">خصم {ent?.storeDiscountPct}% على المتجر</p>
            )}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        {[
          { id: 'points', label: 'بالنقاط' },
          { id: 'mine', label: `متجري${inventory.length ? ` (${inventory.length})` : ''}` },
          ...(servicesAvailable ? [{ id: 'services', label: 'خدمات' }] : [])
        ].map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'btn btn-luxe h-9 flex-1 text-xs' : 'btn btn-ghost h-9 flex-1 text-xs'}
            onClick={() => setTab(t.id as typeof tab)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</p>}
      {err && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{err}</p>}
      {pointsErr && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{pointsErr}</p>}

      {tab === 'points' && (
        <>
          {points === null && <div className="skeleton h-40" />}
          {!points?.signedIn && points && (
            <div className="panel p-4 text-xs text-white/70">
              <Link href="/login" className="font-bold text-gold-300">سجّل دخول</Link> عشان تشتري بالنقاط وتشوف متجرك.
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {catalog.map((item) => (
              <div key={item.id} className="luxe-flat flex flex-col p-3">
                <div
                  className={`mb-2 flex h-16 items-center justify-center rounded-xl bg-gradient-to-br ${item.gradient ?? 'from-white/10 to-white/5'} text-2xl`}
                  aria-hidden="true"
                >
                  {item.emoji ?? '✦'}
                </div>
                <p className="text-[13px] font-bold leading-tight text-white">{item.nameAr}</p>
                <p className="mt-1 text-[11px] text-white/50">{KIND_LABEL[item.kind] ?? item.kind}{item.vipDays ? ` · ${item.vipDays} يوم` : ''}</p>
                {item.remaining !== null && !item.owned && (
                  <p className={`mt-1 text-[10px] font-bold ${item.remaining <= 5 ? 'text-rose-300' : 'text-white/45'}`}>
                    {item.remaining === 0 ? 'خلص' : `آخر ${item.remaining} قطعة`}
                  </p>
                )}
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-sm font-black text-gold-300">{pts(item.price)}</span>
                  <span className="text-[10px] text-white/50">نقطة</span>
                  {item.discountPoints > 0 && (
                    <span className="text-[10px] text-white/35 line-through">{pts(item.pricePoints)}</span>
                  )}
                </div>
                {item.owned ? (
                  <span className="mt-2 block rounded-lg bg-white/5 py-2 text-center text-[11px] text-emerald-300">عندك ✓</span>
                ) : item.soldOut ? (
                  <span className="mt-2 block rounded-lg bg-white/5 py-2 text-center text-[11px] text-white/40">خلص</span>
                ) : item.tierLocked ? (
                  <Link href="/premium" className="mt-2 block rounded-lg border border-gold-400/30 py-2 text-center text-[11px] text-gold-300">
                    لأعضاء {item.minTier}
                  </Link>
                ) : (
                  <button
                    className="btn btn-luxe mt-2 h-8 text-[11px]"
                    disabled={busy === item.code || !points?.signedIn}
                    onClick={() => buy(item)}
                  >
                    {busy === item.code ? '…' : 'اشتري'}
                  </button>
                )}
              </div>
            ))}
          </div>
          {catalog.length === 0 && points && <p className="muted text-center text-xs">المتجر بيتجهّز.</p>}
          <p className="text-center text-[11px] text-white/40">
            الأسعار بالنقاط بس. مفيش دفع بفلوس من هنا، والنقاط مش بتتحوّل لفلوس في المتجر.
          </p>
        </>
      )}

      {tab === 'mine' && (
        <>
          {!points?.signedIn && (
            <div className="panel p-4 text-xs text-white/70">
              <Link href="/login" className="font-bold text-gold-300">سجّل دخول</Link> عشان تشوف مشترياتك.
            </div>
          )}
          {points?.signedIn && inventory.length === 0 && (
            <div className="panel p-8 text-center">
              <p className="text-sm text-white/60">لسه مفيش حاجة في متجرك.</p>
              <button className="btn-outline mt-4" onClick={() => setTab('points')}>اتفرج على المتجر</button>
            </div>
          )}
          <div className="space-y-2">
            {inventory.map((item) => (
              <div key={item.id} className="luxe-flat flex items-center gap-3 p-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.gradient ?? 'from-white/10 to-white/5'} text-xl`}
                  aria-hidden="true"
                >
                  {item.emoji ?? '✦'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-white">{item.nameAr}</p>
                  <p className="text-[11px] text-white/50">
                    {KIND_LABEL[item.kind] ?? item.kind} · اشتريته بـ {pts(item.pricePaid)} نقطة
                  </p>
                </div>
                {item.kind === 'VIP' ? (
                  <span className="text-[11px] text-emerald-300">مفعّل</span>
                ) : item.equipped ? (
                  <span className="text-[11px] text-emerald-300">متجهّز ✓</span>
                ) : (
                  <button
                    className="btn btn-ghost h-8 px-3 text-[11px]"
                    disabled={busy === item.code}
                    onClick={() => equip(item)}
                  >
                    {busy === item.code ? '…' : 'جهّز'}
                  </button>
                )}
              </div>
            ))}
          </div>
          {equippedCount > 0 && (
            <p className="text-center text-[11px] text-white/40">المتجهّز بيظهر على صفحتك وفي التعليقات.</p>
          )}
        </>
      )}

      {tab === 'services' && (
        <>
          <div className="panel p-4">
            <p className="text-sm font-bold text-white">خدمات المنصة</p>
            <p className="muted mt-1 text-xs leading-relaxed">
              خدمات رقمية من فورتريس. تبعت طلب، والدفع بيتم مع الإدارة مباشرة — مش من داخل التطبيق.
            </p>
          </div>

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
                رصيد العروض بيخصم من سعر الخدمة، وباقي المبلغ بيتدفع للإدارة.
              </p>
            </div>
          )}

          {products === null && <div className="skeleton h-40" />}
          {products?.length === 0 && (
            <div className="panel p-8 text-center">
              <p className="text-sm text-white/60">مفيش خدمات متاحة دلوقتي.</p>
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
        </>
      )}
    </div>
  );
}
