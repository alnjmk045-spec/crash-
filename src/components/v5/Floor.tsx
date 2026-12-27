import Link from 'next/link';
import type { GameEntry } from '@/lib/games/registry';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/**
 * The casino floor.
 *
 * Dense, dark and lit from above: large tiles with their own art, gold rims and
 * a category rail per row. Nothing here invents numbers: the RTP badge is the
 * game's published return and the "new" ribbon is the set of games added in the
 * arcade wave.
 */

const NEW_SLUGS = new Set(['coin-flip', 'andar-bahar', 'teen-patti', 'scratch-cards', 'color-prediction', 'aviator', 'dice']);

function hash(slug: string): number {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Deterministic sparkle layout, so a game's art is the same on every render. */
function sparks(slug: string): { x: number; y: number; s: number; o: number }[] {
  const h = hash(slug);
  return Array.from({ length: 7 }, (_, i) => {
    const n = (h >>> (i * 3)) % 1000;
    return { x: 8 + ((n * 37) % 84), y: 6 + ((n * 61) % 70), s: 1 + ((n >> 2) % 3), o: 0.18 + ((n >> 4) % 5) / 12 };
  });
}

export function TileArt({ game, big = false }: { game: GameEntry; big?: boolean }) {
  const dots = sparks(game.slug);
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className={cn('absolute inset-0 bg-gradient-to-br', game.accent)} />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(255,255,255,.16),transparent_55%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_35%,rgba(5,6,10,.55)_75%,rgba(5,6,10,.92))]" />
      <div
        className={cn(
          'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold-300/25',
          big ? 'h-28 w-28' : 'h-20 w-20'
        )}
      />
      <div
        className={cn(
          'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10',
          big ? 'h-40 w-40' : 'h-28 w-28'
        )}
      />
      {dots.map((d, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-gold-200"
          style={{ left: `${d.x}%`, top: `${d.y}%`, width: d.s, height: d.s, opacity: d.o }}
        />
      ))}
      <span
        className={cn(
          'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_6px_18px_rgba(0,0,0,.6)]',
          big ? 'text-6xl' : 'text-4xl'
        )}
      >
        {game.icon}
      </span>
    </div>
  );
}

export function GameTile({ game, lang, wide = false }: { game: GameEntry; lang: Lang; wide?: boolean }) {
  const ar = lang === 'ar';
  return (
    <Link
      href={`/v5/casino/${game.slug}`}
      className={cn(
        'group relative block shrink-0 overflow-hidden rounded-2xl border border-gold-500/20 shadow-[0_18px_40px_-18px_rgba(0,0,0,.9)] transition duration-300 hover:-translate-y-0.5 hover:border-gold-400/50 hover:shadow-[0_22px_50px_-16px_rgba(212,175,55,.35)]',
        wide ? 'aspect-[16/10] w-full' : 'aspect-[3/4] w-[132px]'
      )}
    >
      <TileArt game={game} big={wide} />
      <span className="absolute end-2 top-2 rounded-full border border-gold-300/30 bg-black/45 px-1.5 py-0.5 text-[9px] font-bold text-gold-200 backdrop-blur">
        {game.rtp}
      </span>
      {NEW_SLUGS.has(game.slug) ? (
        <span className="absolute start-2 top-2 rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 px-1.5 py-0.5 text-[9px] font-black text-black">
          {ar ? 'جديد' : 'NEW'}
        </span>
      ) : null}
      <span className="absolute inset-x-0 bottom-0 p-2">
        <span className="block truncate text-[12px] font-black leading-tight text-white">{ar ? game.titleAr : game.titleEn}</span>
        <span className="mt-0.5 block truncate text-[9px] text-white/45">{ar ? game.taglineAr : game.taglineEn}</span>
      </span>
      <span className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,.14)_48%,transparent_60%)]" />
    </Link>
  );
}

export function Rail({
  title,
  games,
  lang,
  href
}: {
  title: string;
  games: GameEntry[];
  lang: Lang;
  href?: string;
}) {
  if (!games.length) return null;
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between px-0.5">
        <h2 className="flex items-center gap-2 text-[13px] font-black text-white">
          <span className="inline-block h-3 w-1 rounded-full bg-gradient-to-b from-amber-300 to-yellow-600" />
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
          <GameTile key={g.slug} game={g} lang={lang} />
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
              ? 'border-gold-400/60 bg-gradient-to-r from-amber-300/20 to-yellow-500/10 text-gold-200'
              : 'border-white/10 bg-white/[0.03] text-white/55'
          )}
        >
          {g.label}
        </Link>
      ))}
    </div>
  );
}

export function FloorHero({
  balanceLabel,
  playHref,
  lang,
  featured
}: {
  balanceLabel?: string;
  playHref: string;
  lang: Lang;
  featured: GameEntry;
}) {
  const ar = lang === 'ar';
  return (
    <section className="relative overflow-hidden rounded-3xl border border-gold-500/25 bg-[radial-gradient(ellipse_at_50%_-20%,rgba(212,175,55,.22),transparent_60%),linear-gradient(180deg,#0c0c11,#05060a)] p-4">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-300/60 to-transparent" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-gold-300/70">FORTRESS CASINO</p>
          <p className="mt-1 font-display text-lg font-black leading-tight text-white">
            {ar ? 'كازينو فورتريس' : 'The Fortress floor'}
          </p>
        </div>
        {balanceLabel ? <span className="rounded-full border border-gold-400/30 bg-black/40 px-2 py-1 text-[10px] font-bold text-gold-200">{balanceLabel}</span> : null}
      </div>
      <div className="mt-3 grid grid-cols-[1.35fr_1fr] gap-2">
        <GameTile game={featured} lang={lang} wide />
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
          <p className="text-[10px] leading-relaxed text-white/50">
            {ar ? 'كل لعبة نتيجتها بتتحسب على الخادم ببذرة معلنة، والنقاط ترفيهية بس.' : 'Every game settles on the server from a published seed. Points are for play only.'}
          </p>
          <Link
            href={playHref}
            className="mt-2 block rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 py-2.5 text-center text-[13px] font-black text-black shadow-[0_10px_26px_rgba(212,175,55,.3)]"
          >
            {ar ? 'العب' : 'Play'}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Small helper so pages can quote the same figure. */
export function pointsLabel(n: number, lang: Lang): string {
  return points(n, lang);
}
