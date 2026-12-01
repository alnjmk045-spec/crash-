'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import GameArt from './GameArt';
import { fmt } from '@/lib/utils';
import {
  CASINO_CATALOG,
  CATEGORY_META,
  PROVIDER_COUNTS,
  type CasinoCategory,
  type CatalogGame
} from '@/lib/casinoCatalog';

type RecentRound = {
  id: string;
  game: string;
  betPoints: number;
  payoutPoints: number;
  multiplier: number;
};

type TopPlayer = { id: string; name: string; points: number };

const FAV_KEY = 'fortress_casino_favs';

export default function CasinoLobby({
  lang,
  balance,
  enabled,
  recent,
  top
}: {
  lang: 'ar' | 'en';
  balance: number | null;
  enabled: boolean;
  recent: RecentRound[];
  top: TopPlayer[];
}) {
  const ar = lang === 'ar';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CasinoCategory | 'ALL' | 'FAV'>('ALL');
  const [provider, setProvider] = useState<string>('ALL');
  const [favs, setFavs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      if (raw) setFavs(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  function toggleFav(slug: string) {
    setFavs((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CASINO_CATALOG.filter((g) => {
      if (category === 'FAV' && !favs.includes(g.slug)) return false;
      if (category !== 'ALL' && category !== 'FAV' && g.category !== category) return false;
      if (provider !== 'ALL' && g.provider !== provider) return false;
      if (q) {
        const hay = `${g.nameEn} ${g.nameAr} ${g.provider}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, category, provider, favs]);

  const hot = useMemo(
    () => CASINO_CATALOG.filter((g) => g.badge === 'hot' || g.badge === 'top').slice(0, 10),
    []
  );
  const fresh = useMemo(() => CASINO_CATALOG.filter((g) => g.badge === 'new').slice(0, 10), []);
  const isFiltering = query.trim() !== '' || category !== 'ALL' || provider !== 'ALL';

  return (
    <div className="casino-shell space-y-8">
      {/* ── HERO ─────────────────────────────────────────────── */}
      <header className="relative overflow-hidden rounded-3xl border border-gold-500/25 bg-casino-royal p-6 sm:p-10">
        <div className="pointer-events-none absolute -end-20 -top-24 h-72 w-72 rounded-full bg-neon-violet/25 blur-3xl" />
        <div className="pointer-events-none absolute -start-24 bottom-0 h-64 w-64 rounded-full bg-neon-cyan/20 blur-3xl" />
        <div className="relative">
          <span className="chip-gold">
            {ar ? 'كازينو النقاط — بلا فلوس حقيقية' : 'Points Casino — no real money'}
          </span>
          <h1 className="mt-4 font-display text-4xl font-black tracking-tight text-white sm:text-5xl">
            {ar ? 'قاعة الألعاب الملكية' : 'The Royal Game Floor'}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/65">
            {ar
              ? `${CASINO_CATALOG.length} لعبة من أشهر المزوّدين العالميين — ماكينات حظ، لايف كازينو، طاولات، كراش، وأركيد. كل جولة عادلة وقابلة للتحقق (Provably Fair) وتُحسب على الخادم.`
              : `${CASINO_CATALOG.length} titles from the world's leading studios — slots, live casino, tables, crash and arcade. Every round is provably fair and settled server-side.`}
          </p>
          {balance !== null ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="casino-stat">
                <span className="text-[11px] uppercase tracking-widest text-white/45">
                  {ar ? 'رصيدك' : 'Balance'}
                </span>
                <span className="text-2xl font-black text-gold-300">{fmt(balance)} 🪙</span>
              </div>
              <Link href="/wallet" className="chip-btn">
                {ar ? 'المحفظة' : 'Wallet'}
              </Link>
              <Link href="/games" className="chip-btn">
                {ar ? 'ألعاب النقاط' : 'Points games'}
              </Link>
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/login" className="chip-btn chip-btn-active">
                {ar ? 'سجّل الدخول للعب' : 'Sign in to play'}
              </Link>
              <Link href="/register" className="chip-btn">
                {ar ? 'حساب جديد' : 'Create account'}
              </Link>
            </div>
          )}
        </div>
      </header>

      {!enabled && (
        <div className="rounded-2xl border border-ruby-500/40 bg-ruby-500/10 px-5 py-4 text-sm text-ruby-300">
          {ar ? 'الكازينو متوقف مؤقتًا من الإدارة.' : 'Casino is temporarily disabled by the admins.'}
        </div>
      )}

      {/* ── SEARCH + CATEGORIES ──────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute inset-y-0 start-4 flex items-center text-white/40">
              🔍
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ar ? 'ابحث عن لعبة أو مزوّد…' : 'Search a game or provider…'}
              className="input w-full !ps-11"
            />
          </div>
          <button
            type="button"
            onClick={() => setCategory(category === 'FAV' ? 'ALL' : 'FAV')}
            className={`chip-btn whitespace-nowrap ${category === 'FAV' ? 'chip-btn-active' : ''}`}
          >
            ★ {ar ? 'المفضلة' : 'Favorites'} {favs.length ? `(${favs.length})` : ''}
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <CatTab active={category === 'ALL'} onClick={() => setCategory('ALL')}>
            {ar ? 'الكل' : 'All'}
          </CatTab>
          {(Object.keys(CATEGORY_META) as CasinoCategory[]).map((c) => (
            <CatTab key={c} active={category === c} onClick={() => setCategory(c)}>
              <span aria-hidden>{CATEGORY_META[c].icon}</span> {ar ? CATEGORY_META[c].ar : CATEGORY_META[c].en}
            </CatTab>
          ))}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <ProvChip active={provider === 'ALL'} onClick={() => setProvider('ALL')}>
            {ar ? 'كل المزوّدين' : 'All providers'}
          </ProvChip>
          {PROVIDER_COUNTS.map((p) => (
            <ProvChip key={p.name} active={provider === p.name} onClick={() => setProvider(p.name)}>
              {p.name} <span className="opacity-50">{p.count}</span>
            </ProvChip>
          ))}
        </div>
      </div>

      {/* ── CURATED ROWS (only when not filtering) ───────────── */}
      {!isFiltering && (
        <>
          <Row title={ar ? '🔥 الأكثر رواجًا الآن' : '🔥 Trending now'} games={hot} lang={lang} favs={favs} onFav={toggleFav} enabled={enabled} />
          <Row title={ar ? '✨ وصل حديثًا' : '✨ New arrivals'} games={fresh} lang={lang} favs={favs} onFav={toggleFav} enabled={enabled} />
        </>
      )}

      {/* ── MAIN GRID ────────────────────────────────────────── */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="font-display text-2xl font-black text-white">
            {category === 'FAV'
              ? ar
                ? 'ألعابك المفضلة'
                : 'Your favorites'
              : ar
                ? 'كل الألعاب'
                : 'All games'}
          </h2>
          <span className="text-xs text-white/40">
            {filtered.length} {ar ? 'لعبة' : 'games'}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-black/25 px-6 py-14 text-center">
            <p className="text-3xl">🎰</p>
            <p className="mt-3 text-sm text-white/50">
              {category === 'FAV'
                ? ar
                  ? 'لا توجد ألعاب في المفضلة بعد — اضغط ★ على أي لعبة.'
                  : 'No favorites yet — tap ★ on any game.'
                : ar
                  ? 'لا توجد نتائج مطابقة.'
                  : 'No matching games.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((g) => (
              <GameTile
                key={g.slug}
                game={g}
                lang={lang}
                enabled={enabled}
                fav={favs.includes(g.slug)}
                onFav={() => toggleFav(g.slug)}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── ACTIVITY ─────────────────────────────────────────── */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="casino-card p-5">
          <h3 className="mb-3 font-display text-lg font-black text-white">
            {ar ? 'آخر جولاتك' : 'Your last rounds'}
          </h3>
          {recent.length === 0 ? (
            <p className="text-sm text-white/40">
              {ar ? 'لا توجد جولات بعد — ابدأ بطاولة.' : 'No rounds yet — start at a table.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {recent.map((r) => {
                const win = r.payoutPoints > r.betPoints;
                return (
                  <li
                    key={r.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-sm"
                  >
                    <span className="font-bold text-white/80">{r.game}</span>
                    <span className="text-white/50">{r.multiplier}×</span>
                    <span className={win ? 'font-black text-jade-400' : 'font-black text-ruby-400'}>
                      {win ? '+' : ''}
                      {fmt(r.payoutPoints - r.betPoints)} ★
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="casino-card p-5">
          <h3 className="mb-3 font-display text-lg font-black text-white">
            {ar ? 'أفضل اللاعبين اليوم' : 'Top players today'}
          </h3>
          {top.length === 0 ? (
            <p className="text-sm text-white/40">
              {ar ? 'اللوحة فاضية — كن الأول.' : 'Leaderboard is empty — be the first.'}
            </p>
          ) : (
            <ol className="space-y-2">
              {top.map((t, i) => (
                <li
                  key={t.id}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/25 px-3 py-2"
                >
                  <span className="w-5 text-center font-black text-gold-400">{i + 1}</span>
                  <span className="flex-1 truncate text-sm font-bold text-white/85">{t.name}</span>
                  <span className="text-sm font-black text-gold-300">{fmt(t.points)} ★</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <p className="text-center text-[11px] leading-relaxed text-white/30">
        {ar
          ? 'اللعب بالنقاط فقط. لا يتم إيداع أو سحب أموال حقيقية داخل الكازينو. الحد اليومي للخسارة محدود لحماية حسابك.'
          : 'Points only. No real-money deposits or withdrawals inside the casino. Daily loss is capped to protect your account.'}
      </p>
    </div>
  );
}

function CatTab({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-bold transition ${
        active
          ? 'border-gold-400/60 bg-gold-500/20 text-gold-200'
          : 'border-white/10 bg-black/25 text-white/60 hover:border-white/25 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

function ProvChip({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
        active
          ? 'border-gold-400/50 bg-gold-500/15 text-gold-200'
          : 'border-white/10 bg-black/20 text-white/50 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

function Row({
  title,
  games,
  lang,
  favs,
  onFav,
  enabled
}: {
  title: string;
  games: CatalogGame[];
  lang: 'ar' | 'en';
  favs: string[];
  onFav: (slug: string) => void;
  enabled: boolean;
}) {
  if (games.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 font-display text-xl font-black text-white">{title}</h2>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {games.map((g) => (
          <div key={g.slug} className="w-40 shrink-0 sm:w-44">
            <GameTile game={g} lang={lang} enabled={enabled} fav={favs.includes(g.slug)} onFav={() => onFav(g.slug)} />
          </div>
        ))}
      </div>
    </section>
  );
}

function GameTile({
  game,
  lang,
  enabled,
  fav,
  onFav
}: {
  game: CatalogGame;
  lang: 'ar' | 'en';
  enabled: boolean;
  fav: boolean;
  onFav: () => void;
}) {
  const ar = lang === 'ar';
  return (
    <div className="group relative">
      <Link
        href={enabled ? `/casino/${game.slug}` : '#'}
        aria-disabled={!enabled}
        className="block overflow-hidden rounded-2xl border border-white/10 bg-black/40 transition hover:-translate-y-1 hover:border-gold-400/40 hover:shadow-[0_20px_50px_-20px_rgba(212,175,55,0.5)]"
      >
        <GameArt game={game} className="aspect-[4/5] w-full" />
        <div className="space-y-1 px-3 py-2.5">
          <h3 className="truncate text-sm font-black text-white">{ar ? game.nameAr : game.nameEn}</h3>
          <p className="truncate text-[10px] text-white/45">
            {game.provider} · RTP {game.rtp}
          </p>
        </div>
      </Link>
      <button
        type="button"
        onClick={onFav}
        aria-label={ar ? 'إضافة للمفضلة' : 'Add to favorites'}
        className={`absolute end-2 top-2 grid h-8 w-8 place-items-center rounded-full border backdrop-blur transition ${
          fav
            ? 'border-gold-400/70 bg-gold-500/30 text-gold-200'
            : 'border-white/15 bg-black/40 text-white/60 hover:text-gold-200'
        }`}
      >
        ★
      </button>
    </div>
  );
}
