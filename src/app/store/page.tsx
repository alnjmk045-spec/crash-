'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import { useIsPlayBuild } from '@/components/AppVariantProvider';
import {
  artFor,
  categoryOf,
  CATEGORIES,
  HERO_ORDER,
  isEquippable,
  rarityOf,
  RARITY_LABEL,
  RARITY_RANK,
  type Rarity,
  type StoreCategory
} from '@/lib/store-meta';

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
  /** The wallet cosmetics are actually paid from: wheel prizes, not money. */
  rewardBalance: number;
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
  // Play build: the points store stays; the cash services tab does not (its
  // order endpoint is blocked server-side).
  const play = useIsPlayBuild();

  const [points, setPoints] = useState<PointsPayload | null>(null);
  const [pointsErr, setPointsErr] = useState('');

  const [products, setProducts] = useState<Product[] | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [errCode, setErrCode] = useState<string | null>(null);
  const [cat, setCat] = useState<StoreCategory | 'all'>('all');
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
    setErrCode(null);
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
      setErrCode(item.code);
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
    if (play && tab === 'services') setTab('points');
    if (tab === 'services' && products && products.length === 0) setTab('points');
  }, [tab, products]);

  const view = useMemo(() => {
    const items = catalog.map((c) => ({ ...c, rarity: rarityOf(c.code, c.pricePoints), category: categoryOf(c.code, c.kind) }));
    const hero =
      HERO_ORDER.map((code) => items.find((i) => i.code === code && !i.owned && !i.soldOut && !i.tierLocked)).find(Boolean) ??
      items.filter((i) => !i.owned).sort((x, y) => RARITY_RANK[y.rarity] - RARITY_RANK[x.rarity])[0] ??
      null;
    const list = items
      .filter((i) => (cat === 'all' ? true : i.category === cat))
      .filter((i) => !(cat === 'all' && hero && i.code === hero.code))
      .sort((x, y) => RARITY_RANK[y.rarity] - RARITY_RANK[x.rarity] || y.pricePoints - x.pricePoints);
    const present = new Set(items.map((i) => i.category));
    return { hero, list, present };
  }, [catalog, cat]);

  // Cosmetics are paid from the reward wallet, never from the points that
  // convert to money. The store speaks in that balance only, so a member never
  // sees a number here that cannot buy the thing next to it.
  const balance = points?.rewardBalance ?? 0;

  function BuyArea({ item, big = false }: { item: CatalogItem & { rarity: Rarity }; big?: boolean }) {
    const base = big ? 'h-11 text-sm' : 'h-9 text-xs';
    if (item.owned) {
      return <span className={`flex items-center justify-center rounded-xl bg-white/5 text-emerald-300 ${base}`}>عندك ✓</span>;
    }
    if (item.soldOut) {
      return <span className={`flex items-center justify-center rounded-xl bg-white/5 text-white/40 ${base}`}>خلص</span>;
    }
    if (item.tierLocked) {
      return (
        <Link href="/premium" className={`flex items-center justify-center rounded-xl border border-gold-400/30 text-gold-300 ${base}`}>
          لأعضاء {item.minTier}
        </Link>
      );
    }
    const short = points?.signedIn && balance < item.price ? item.price - balance : 0;
    return (
      <div>
        <button
          className={`w-full rounded-xl font-bold transition active:scale-[.98] disabled:opacity-60 ${base} ${
            item.rarity === 'legendary' || big
              ? 'bg-gold-sheen text-black shadow-gold'
              : 'border border-white/20 bg-white/[0.06] text-white hover:bg-white/10'
          }`}
          disabled={busy === item.code || !points?.signedIn || (Boolean(points?.signedIn) && balance < item.price)}
          onClick={() => buy(item)}
        >
          {busy === item.code ? '…' : 'اشتري'}
        </button>
        {short > 0 && errCode !== item.code && <p className="mt-1 text-center text-[10px] text-white/40">ناقصك {pts(short)} نقطة</p>}
        {err && errCode === item.code && (
          <p className="mt-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1.5 text-center text-[11px] leading-snug text-red-300">{err}</p>
        )}
      </div>
    );
  }

  return (
    <div className="fx-page-flat mx-auto max-w-5xl space-y-4 px-0 py-4">
      <header className="fx-page-hero fx-rise flex items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src="/3d/obj-bag.webp"
            alt=""
            width={360}
            height={360}
            decoding="async"
            className="h-14 w-14 shrink-0 object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.85)]"
          />
          <div>
            <p className="text-[11px] font-bold tracking-widest text-gold-300/80">♛ FORTRESS</p>
            <h1 className="text-2xl font-black leading-tight text-white">متجر فورتريس</h1>
          </div>
        </div>
        {points?.signedIn && (
          <div className="flex items-center gap-2 rounded-2xl border border-gold-400/35 bg-[linear-gradient(140deg,rgba(212,175,55,.22),rgba(0,0,0,.66))] px-3 py-1.5">
            <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#fde68a,#b8860b)] text-[13px] font-black text-black shadow-[0_0_12px_-2px_rgba(212,175,55,.85)]">♛</span>
            <div className="text-left">
              <p className="text-[10px] font-bold text-gold-200/70">رصيد المكافآت</p>
              <p className="text-base font-black leading-tight text-gold-300">
                {pts(points.rewardBalance)} <span className="text-[10px] font-bold text-gold-200/60">نقطة</span>
              </p>
            </div>
          </div>
        )}
      </header>

      {points?.signedIn && (ent?.active || Boolean(ent?.storeDiscountPct)) && (
        <p className="text-[11px] text-white/50">
          باقتك: {ent?.tier} · مضاعف ×{ent?.multiplier}
          {Boolean(ent?.storeDiscountPct) && <span className="text-emerald-300"> · خصم {ent?.storeDiscountPct}% على المتجر</span>}
        </p>
      )}

      <div className="flex gap-2">
        {[
          { id: 'points', label: 'المتجر' },
          { id: 'mine', label: `مجموعتي${inventory.length ? ` (${inventory.length})` : ''}` },
          ...(servicesAvailable && !play ? [{ id: 'services', label: 'خدمات' }] : [])
        ].map((t) => (
          <button
            key={t.id}
            className={
              tab === t.id
                ? 'h-9 flex-1 rounded-xl bg-gold-sheen text-xs font-black text-black shadow-[0_6px_18px_-8px_rgba(212,175,55,.9)]'
                : 'h-9 flex-1 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-bold text-white/70'
            }
            onClick={() => setTab(t.id as typeof tab)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</p>}
      {err && !errCode && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{err}</p>}
      {pointsErr && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{pointsErr}</p>}

      {tab === 'points' && (
        <>
          {points === null && <div className="skeleton h-80 rounded-3xl" />}
          {!points?.signedIn && points && (
            <div className="panel p-3 text-xs text-white/70">
              <Link href="/login" className="font-bold text-gold-300">سجّل دخول</Link> عشان تشتري بالنقاط وتشوف مجموعتك.
            </div>
          )}

          {view.hero && cat === 'all' && (
            <section
              className="relative isolate overflow-hidden rounded-3xl border border-gold-400/40 bg-black shadow-[0_0_0_1px_rgba(212,175,55,.15),0_24px_60px_-24px_rgba(212,175,55,.45)]"
              aria-label="القطعة المميزة"
            >
              {artFor(view.hero.code) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={artFor(view.hero.code) as string}
                  alt=""
                  width={560}
                  height={560}
                  fetchPriority="high"
                  decoding="async"
                  className="absolute inset-0 -z-10 h-full w-full object-cover"
                />
              )}
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/55 to-transparent" />
              <div className="flex min-h-[240px] flex-col justify-end gap-2 p-4 pt-24 sm:min-h-[380px] sm:pt-40">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-gold-sheen px-2.5 py-0.5 text-[10px] font-black text-black">{RARITY_LABEL[view.hero.rarity]}</span>
                  <span className="text-[11px] font-bold text-gold-200/90">قطعة الأسبوع</span>
                </div>
                <h2 className="text-2xl font-black leading-tight text-white">{view.hero.nameAr}</h2>
                {view.hero.description && <p className="line-clamp-2 text-xs leading-relaxed text-white/70">{view.hero.description}</p>}
                <div className="mt-1 flex items-center gap-3">
                  {view.hero.remaining !== null && (
                    <span className="text-[11px] font-bold text-rose-300">
                      {view.hero.remaining === 0 ? 'خلص' : `آخر ${view.hero.remaining} قطعة`}
                    </span>
                  )}
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black text-gold-300">{pts(view.hero.price)}</span>
                    <span className="text-xs text-white/60">نقطة</span>
                    {view.hero.discountPoints > 0 && <span className="text-xs text-white/40 line-through">{pts(view.hero.pricePoints)}</span>}
                  </div>
                  <div className="flex-1">
                    <BuyArea item={view.hero} big />
                  </div>
                </div>
              </div>
            </section>
          )}

          <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [-webkit-mask-image:linear-gradient(to_right,transparent,black_20px,black_calc(100%-20px),transparent)] [mask-image:linear-gradient(to_right,transparent,black_20px,black_calc(100%-20px),transparent)]" role="tablist" aria-label="التصنيفات">
            <div className="flex w-max gap-2 pb-1">
              {[{ id: 'all' as const, label: 'الكل' }, ...CATEGORIES.filter((c) => view.present.has(c.id))].map((c) => (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={cat === c.id}
                  onClick={() => setCat(c.id)}
                  className={
                    cat === c.id
                      ? 'h-9 shrink-0 rounded-xl bg-gold-sheen px-4 text-xs font-black text-black shadow-[0_6px_18px_-8px_rgba(212,175,55,.9)]'
                      : 'h-9 shrink-0 rounded-xl border border-gold-400/20 bg-[linear-gradient(160deg,rgba(212,175,55,.10),rgba(255,255,255,.02))] px-4 text-xs font-bold text-white/75 transition hover:border-gold-400/40 hover:text-white'
                  }
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {view.list.map((item, idx) => {
              const art = artFor(item.code);
              const ring =
                item.rarity === 'legendary'
                  ? 'border-gold-400/60 shadow-[0_0_28px_-8px_rgba(212,175,55,.55)]'
                  : item.rarity === 'epic'
                    ? 'border-violet-400/45'
                    : item.rarity === 'rare'
                      ? 'border-sky-400/40'
                      : 'border-white/12';
              const chip =
                item.rarity === 'legendary'
                  ? 'bg-gold-sheen text-black'
                  : item.rarity === 'epic'
                    ? 'bg-violet-500/25 text-violet-200'
                    : item.rarity === 'rare'
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'bg-white/10 text-white/70';
              return (
                <article key={item.id} className={`flex flex-col overflow-hidden rounded-2xl border bg-[#0b0b0d] ${ring}`}>
                  <div className="relative aspect-square w-full bg-black">
                    {art ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={art}
                        alt={item.nameAr}
                        width={560}
                        height={560}
                        loading={idx < 4 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-4xl text-gold-300/70">♛</div>
                    )}
                    <span className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-black backdrop-blur ${chip}`}>
                      {RARITY_LABEL[item.rarity]}
                    </span>
                    {item.remaining !== null && !item.owned && (
                      <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                        {item.remaining === 0 ? 'خلص' : `آخر ${item.remaining}`}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-3">
                    <div>
                      <h3 className="text-[13px] font-bold leading-[1.7] text-white">{item.nameAr}</h3>
                      <p className="mt-0.5 text-[10px] text-white/45">
                        {CATEGORIES.find((c) => c.id === item.category)?.label}
                        {item.vipDays ? ` · ${item.vipDays} يوم` : ''}
                      </p>
                    </div>
                    <div className="mt-auto flex items-baseline gap-1">
                      <span className="text-base font-black text-white">{pts(item.price)}</span>
                      <span className="text-[10px] text-white/50">نقطة</span>
                      {item.discountPoints > 0 && <span className="text-[10px] text-white/35 line-through">{pts(item.pricePoints)}</span>}
                    </div>
                    <BuyArea item={item} />
                  </div>
                </article>
              );
            })}
          </div>
          {catalog.length > 0 && view.list.length === 0 && <p className="muted text-center text-xs">مفيش قطع في التصنيف ده.</p>}
          {catalog.length === 0 && points && <p className="muted text-center text-xs">المتجر بيتجهّز.</p>}
          <p className="text-center text-[11px] leading-relaxed text-white/40">
            الأسعار بالنقاط بس، ومفيش دفع بفلوس من هنا. الإطارات والصور بتتجهّز على طول من «مجموعتي»، وباقي القطع بتتحفظ في مجموعتك.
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
            <div className="overflow-hidden rounded-2xl border border-gold-400/20 bg-ink-850/70">
              <div className="relative h-32 overflow-hidden bg-ink-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/store-art/empty-mine.webp" alt="" className="h-full w-full object-cover" loading="eager" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/25 to-transparent" />
              </div>
              <div className="p-5 text-center">
                <p className="text-sm font-black text-white">لسه مفيش حاجة في متجرك</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/55">أي حاجة تشتريها بالنقاط بتظهر هنا، وتقدر تجهّزها على حسابك.</p>
                <button className="btn-outline mt-4" onClick={() => setTab('points')}>اتفرج على المتجر</button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {inventory.map((item) => (
              <article key={item.id} className="overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-850/70">
                <div className="relative h-24 overflow-hidden bg-ink-900">
                  {artFor(item.code) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={artFor(item.code) as string}
                      alt={item.nameAr}
                      width={640}
                      height={360}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-3xl text-gold-300/70" aria-hidden="true">
                      ♛
                    </div>
                  )}
                  {item.equipped && (
                    <span className="absolute end-2 top-2 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 backdrop-blur">
                      متجهّز ✓
                    </span>
                  )}
                </div>
                <div className="space-y-1.5 p-3">
                  <p className="truncate text-[13px] font-bold text-white">{item.nameAr}</p>
                  <p className="text-[10px] text-white/45">
                    {CATEGORIES.find((c) => c.id === categoryOf(item.code, item.kind))?.label ?? KIND_LABEL[item.kind]} ·{' '}
                    {pts(item.pricePaid)} نقطة
                  </p>
                  {item.kind === 'VIP' ? (
                    <span className="text-[11px] text-emerald-300">مفعّل</span>
                  ) : !isEquippable(item.kind) ? (
                    <span className="text-[11px] text-white/50">في مجموعتك</span>
                  ) : item.equipped ? null : (
                    <button
                      className="btn btn-ghost h-8 w-full text-[11px]"
                      disabled={busy === item.code}
                      onClick={() => equip(item)}
                    >
                      {busy === item.code ? '…' : 'جهّز'}
                    </button>
                  )}
                </div>
              </article>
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
