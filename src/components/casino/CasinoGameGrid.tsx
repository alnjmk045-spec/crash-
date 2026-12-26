'use client';

import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import { GAMES, GAME_CATEGORIES, type GameCategory } from '@/lib/games/registry';
import { TILE_ART } from '@/lib/casino/art';
import { SlugArt } from '@/components/casino/SlugArt';

type Props = { enabled: boolean; lang: 'ar' | 'en' };

export function filterCasinoGames(
  games: typeof GAMES,
  category: GameCategory | 'all',
  query: string
) {
  const q = query.trim().toLocaleLowerCase();
  return games.filter((game) => {
    if (category !== 'all' && game.category !== category) return false;
    if (!q) return true;
    return [game.titleAr, game.titleEn, game.taglineAr, game.taglineEn]
      .some((value) => value.toLocaleLowerCase().includes(q));
  });
}

export function CasinoGameGrid({ enabled, lang }: Props) {
  const ar = lang === 'ar';
  const [category, setCategory] = useState<GameCategory | 'all'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterCasinoGames(GAMES, category, query),
    [category, query]
  );

  return (
    <section className="space-y-5" aria-label={ar ? 'كتالوج ألعاب الكازينو' : 'Casino game catalogue'}>
      <div className="relative overflow-hidden rounded-[28px] border border-gold-400/20 bg-[radial-gradient(ellipse_at_85%_0%,rgba(212,175,55,.16),transparent_42%),linear-gradient(135deg,rgba(25,22,16,.96),rgba(7,8,12,.98))] p-4 shadow-[0_22px_70px_rgba(0,0,0,.35)] sm:p-6">
        <div className="pointer-events-none absolute -end-16 -top-24 h-64 w-64 rounded-full border border-gold-300/10" />
        <div className="pointer-events-none absolute -end-8 -top-16 h-48 w-48 rounded-full border border-gold-300/10" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.28em] text-gold-300/70">FORTRESS · GAME COLLECTION</p>
            <h2 className="mt-2 font-display text-2xl font-black text-white sm:text-3xl">
              {ar ? 'اختر لعبتك التالية' : 'Choose your next game'}
            </h2>
            <p className="mt-2 max-w-xl text-xs leading-6 text-white/50">
              {ar ? 'كل الألعاب في مكان واحد، بتجربة واضحة وسريعة على الموبايل والكمبيوتر.' : 'Every game in one place, with a clear, fast experience on mobile and desktop.'}
            </p>
          </div>
          <label className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-black/35 px-4 py-3 md:max-w-xs">
            <span aria-hidden className="text-white/45">⌕</span>
            <span className="sr-only">{ar ? 'ابحث عن لعبة' : 'Search games'}</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={ar ? 'ابحث عن لعبة...' : 'Search games...'}
              className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/30"
            />
            {query ? <button type="button" onClick={() => setQuery('')} className="text-xs text-gold-200">{ar ? 'مسح' : 'Clear'}</button> : null}
          </label>
        </div>
        <div className="relative mt-5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label={ar ? 'تصفية حسب الفئة' : 'Filter by category'}>
          <CategoryButton active={category === 'all'} onClick={() => setCategory('all')}>{ar ? 'كل الألعاب' : 'All games'} <span>{GAMES.length}</span></CategoryButton>
          {GAME_CATEGORIES.map((item) => (
            <CategoryButton key={item.key} active={category === item.key} onClick={() => setCategory(item.key)}>
              {ar ? item.titleAr : item.titleEn}
              <span>{GAMES.filter((game) => game.category === item.key).length}</span>
            </CategoryButton>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between px-1">
        <div>
          <h3 className="font-display text-lg font-black text-white">{ar ? 'جميع الألعاب' : 'All games'}</h3>
          <p className="mt-1 text-[11px] text-white/40">{ar ? 'اختيارات FORTRESS الأصلية' : 'FORTRESS original selection'}</p>
        </div>
        <span className="rounded-full border border-gold-400/20 bg-gold-400/[0.07] px-3 py-1 text-xs font-bold text-gold-200">
          {filtered.length} / {GAMES.length}
        </span>
      </div>

      {filtered.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((game) => {
            const art = TILE_ART[game.slug];
            const href = game.mode === 'skill' ? `/skill/${game.slug}` : `/casino/${game.slug}`;
            const content = (
              <>
                <div className="relative aspect-[1.48] overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(ellipse_at_50%_80%,rgba(212,175,55,.16),transparent_62%),linear-gradient(145deg,#242016,#0b0c10)]">
                  {art ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={art.src} srcSet={`${art.src400} 400w, ${art.src800} 800w`} sizes="(min-width: 1280px) 280px, (min-width: 640px) 45vw, 48vw" alt="" loading="lazy" decoding="async" className="h-full w-full object-contain p-2 transition duration-500 group-hover:scale-105" />
                  ) : <SlugArt slug={game.slug} className="h-full w-full transition duration-500 group-hover:scale-105" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-white/[0.03]" />
                  <span className="absolute start-3 top-3 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[9px] font-black text-white/75 backdrop-blur">
                    {game.mode === 'skill' ? (ar ? 'مهارة' : 'SKILL') : game.category === 'classic' ? (ar ? 'كلاسيك' : 'CLASSIC') : (ar ? 'أصلية' : 'ORIGINAL')}
                  </span>
                  <span className="absolute bottom-3 end-3 text-2xl drop-shadow-lg">{game.icon}</span>
                </div>
                <div className="px-1 pb-1 pt-3">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="line-clamp-1 text-sm font-black text-white transition group-hover:text-gold-200 sm:text-base">{ar ? game.titleAr : game.titleEn}</h4>
                    <span className="shrink-0 text-[10px] font-bold text-gold-300/80">{game.mode === 'skill' ? '◆' : game.rtp}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 min-h-8 text-[10px] leading-4 text-white/45 sm:text-xs">{ar ? game.taglineAr : game.taglineEn}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-2.5">
                    <span className="text-[10px] font-bold text-gold-300">{game.mode === 'skill' ? (ar ? 'ابدأ التحدي' : 'Play challenge') : (ar ? 'العب الآن' : 'Play now')}</span>
                    <span aria-hidden className="text-xs text-white/40 transition group-hover:translate-x-[-3px] group-hover:text-gold-200">{ar ? '←' : '→'}</span>
                  </div>
                </div>
              </>
            );
            return enabled ? (
              <Link key={game.slug} href={href} className="casino-card group relative min-w-0 overflow-hidden rounded-[22px] border border-white/[0.08] bg-[#101115] p-2.5 transition duration-300 hover:-translate-y-1 hover:border-gold-300/35 hover:shadow-[0_18px_42px_rgba(0,0,0,.38)] sm:p-3">
                {content}
              </Link>
            ) : (
              <div key={game.slug} aria-disabled="true" className="casino-card min-w-0 overflow-hidden rounded-[22px] border border-white/[0.06] bg-[#101115] p-2.5 opacity-45 sm:p-3">
                {content}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-5 py-12 text-center">
          <div className="text-3xl">⌕</div>
          <p className="mt-3 text-sm font-bold text-white/75">{ar ? 'مفيش ألعاب مطابقة للبحث' : 'No games match your search'}</p>
          <button type="button" onClick={() => { setQuery(''); setCategory('all'); }} className="mt-3 text-xs font-bold text-gold-300">{ar ? 'عرض كل الألعاب' : 'Show all games'}</button>
        </div>
      )}
      {!enabled ? <p className="text-center text-xs text-white/40">{ar ? 'الألعاب متوقفة مؤقتًا من الإدارة.' : 'Games are temporarily disabled by an administrator.'}</p> : null}
    </section>
  );
}

function CategoryButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-[11px] font-bold transition ${active ? 'border-gold-300/45 bg-gold-300/15 text-gold-100 shadow-[0_0_22px_rgba(212,175,55,.08)]' : 'border-white/10 bg-white/[0.025] text-white/55 hover:border-white/20 hover:text-white'}`}>
      {children}
    </button>
  );
}
