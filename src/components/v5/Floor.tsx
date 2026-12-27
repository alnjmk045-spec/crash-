import Link from 'next/link';
import type { GameEntry } from '@/lib/games/registry';
import type { Lang } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { GameArt } from '@/components/games/Art';
import { tileArt } from '@/lib/v5/art';

/**
 * The casino floor.
 *
 * Full-bleed art per game, the published return on the tile, and a real count
 * of players from the last hour. Nothing on this screen is invented: the counts
 * come from settled rounds and the winners strip is a list of actual payouts.
 */

const NEW_SLUGS = new Set(['coin-flip', 'andar-bahar', 'teen-patti', 'scratch-cards', 'color-prediction', 'aviator', 'dice']);

export function GameTile({
  game,
  lang,
  wide = false,
  live
}: {
  game: GameEntry;
  lang: Lang;
  wide?: boolean;
  live?: number;
}) {
  const ar = lang === 'ar';
  return (
    <Link
      href={`/v5/casino/${game.slug}`}
      className={cn(
        'group relative block shrink-0 overflow-hidden rounded-2xl border border-gold-500/25 shadow-[0_18px_40px_-18px_rgba(0,0,0,.95)] transition duration-300 hover:-translate-y-0.5 hover:border-gold-300/60 hover:shadow-[0_24px_55px_-16px_rgba(212,175,55,.45)]',
        wide ? 'aspect-[16/10] w-full' : 'aspect-[3/4] w-[136px]'
      )}
    >
      {tileArt(game.slug) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={tileArt(game.slug) as string} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <GameArt slug={game.slug} className="absolute inset-0 h-full w-full object-cover" />
      )}
      <span className="absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-black/55 to-transparent" />
      <span className="absolute end-1.5 top-1.5 rounded-md border border-gold-300/40 bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-gold-200 backdrop-blur">
        {game.rtp}
      </span>
      {NEW_SLUGS.has(game.slug) ? (
        <span className="absolute start-1.5 top-1.5 rounded-md bg-gradient-to-r from-amber-300 to-yellow-500 px-1.5 py-0.5 text-[9px] font-black text-black">
          {ar ? 'جديد' : 'NEW'}
        </span>
      ) : null}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-2 pt-8">
        <span className="block text-[12.5px] font-black leading-tight text-white">{ar ? game.titleAr : game.titleEn}</span>
        <span className="mt-1 flex items-center gap-1 text-[9px] font-bold text-emerald-300/90">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,.9)]" />
          {live && live > 0 ? `${live} ${ar ? 'لاعب' : 'playing'}` : ar ? 'متاح' : 'open'}
        </span>
      </span>
      <span className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,.16)_48%,transparent_60%)]" />
    </Link>
  );
}

export function Rail({
  title,
  games,
  lang,
  href,
  live
}: {
  title: string;
  games: GameEntry[];
  lang: Lang;
  href?: string;
  live?: Record<string, number>;
}) {
  if (!games.length) return null;
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between px-0.5">
        <h2 className="flex items-center gap-2 text-[13px] font-black text-white">
          <span className="inline-block h-3.5 w-1 rounded-full bg-gradient-to-b from-amber-200 to-yellow-600 shadow-[0_0_10px_rgba(212,175,55,.7)]" />
          {title}
        </h2>
        {href ? (
          <Link href={href} className="text-[10px] font-bold text-gold-300/80">
            {lang === 'ar' ? 'الكل' : 'All'}
          </Link>
        ) : null}
      </div>
      <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {games.map((g) => (
          <GameTile key={g.slug} game={g} lang={lang} live={live?.[g.slug]} />
        ))}
      </div>
    </section>
  );
}

export function CategoryChips({ lang, groups }: { lang: Lang; groups: { key: string; label: string; href: string }[] }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {groups.map((g, i) => (
        <Link
          key={g.key}
          href={g.href}
          className={cn(
            'shrink-0 rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition',
            i === 0
              ? 'border-gold-400/70 bg-gradient-to-r from-amber-300/25 to-yellow-500/10 text-gold-100 shadow-[0_0_18px_rgba(212,175,55,.25)]'
              : 'border-white/10 bg-white/[0.03] text-white/55'
          )}
        >
          {g.label}
        </Link>
      ))}
    </div>
  );
}

/** The flagship: the game's own art across the whole panel, with its name on it. */
export function FloorHero({
  lang,
  playHref,
  featured,
  badge
}: {
  lang: Lang;
  playHref: string;
  featured: GameEntry;
  badge?: string;
}) {
  const ar = lang === 'ar';
  return (
    <section className="relative overflow-hidden rounded-3xl border border-gold-500/30 shadow-[0_26px_60px_-24px_rgba(212,175,55,.35)]">
      <div className="relative aspect-[16/11] w-full">
        {tileArt(featured.slug) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={tileArt(featured.slug) as string} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <GameArt slug={featured.slug} wide className="absolute inset-0 h-full w-full" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,6,10,.15)_0%,rgba(5,6,10,.35)_45%,rgba(5,6,10,.94)_100%)]" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <span className="rounded-full border border-gold-300/40 bg-black/45 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] text-gold-200 backdrop-blur">
            {ar ? 'الأكثر لعبًا' : 'Top pick'}
          </span>
          {badge ? (
            <span className="rounded-full border border-white/15 bg-black/45 px-2 py-0.5 text-[9px] font-bold text-white/70 backdrop-blur">
              {badge}
            </span>
          ) : null}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3">
          <div className="min-w-0">
            <p className="font-display text-xl font-black leading-tight text-white drop-shadow">{ar ? featured.titleAr : featured.titleEn}</p>
            <p className="mt-0.5 text-[10px] text-gold-200/80">
              {ar ? `عائد ${featured.rtp}` : `RTP ${featured.rtp}`}
            </p>
          </div>
          <Link
            href={playHref}
            className="shrink-0 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 px-5 py-2.5 text-[13px] font-black text-black shadow-[0_12px_30px_rgba(212,175,55,.45)]"
          >
            {ar ? 'العب' : 'Play'}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** A moving strip of real payouts, newest first. */
export function WinnersStrip({
  rows,
  lang
}: {
  rows: { game: string; amount: number; at: string }[];
  lang: Lang;
}) {
  const ar = lang === 'ar';
  if (!rows.length) return null;
  const doubled = [...rows, ...rows];
  return (
    <div className="relative overflow-hidden rounded-xl border border-gold-500/20 bg-black/40 py-1.5">
      <div className="pointer-events-none absolute inset-y-0 start-0 z-10 w-8 bg-gradient-to-r from-[#05060a] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 end-0 z-10 w-8 bg-gradient-to-l from-[#05060a] to-transparent" />
      <div className="flex w-max animate-[marquee_38s_linear_infinite] gap-4 whitespace-nowrap px-3 text-[11.5px]">
        {doubled.map((r, i) => (
          <span key={`${r.game}-${i}`} className="flex items-center gap-1.5 text-white/55">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/90" />
            <span className="font-bold text-white/75">{r.game}</span>
            <span className="font-mono text-emerald-300">+{r.amount}</span>
            <span className="text-white/25">{ar ? 'نقطة' : 'pts'}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
