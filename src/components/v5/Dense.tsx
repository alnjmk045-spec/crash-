import Link from 'next/link';
import type { GameEntry } from '@/lib/games/registry';
import type { Lang } from '@/lib/i18n';
import { GameArt } from '@/components/games/Art';
import { tileArt } from '@/lib/v5/art';

/**
 * The dense floor.
 *
 * Four tiles to a row at phone width, 6px gutters, a 16:9 picture, one line of
 * name and the published return in the corner. The shape follows the reference
 * layout Kareem picked on 31 Dec: small tiles, tight rows, no air.
 */

export function DenseGrid({ games, lang }: { games: GameEntry[]; lang: Lang }) {
  const ar = lang === 'ar';
  return (
    <ul className="grid grid-cols-4 gap-[6px]">
      {games.map((g) => (
        <li key={g.slug}>
          <Link href={`/v5/casino/${g.slug}`} className="group block">
            <span className="relative block aspect-video overflow-hidden rounded-md bg-[#1b3350]">
              {tileArt(g.slug) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tileArt(g.slug) as string} alt="" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <GameArt slug={g.slug} className="absolute inset-0 h-full w-full object-cover" />
              )}
              <span className="absolute start-0 top-0 m-[3px] rounded-sm bg-[#7eac2f] px-1 text-[8px] font-black leading-[13px] text-white">
                {g.rtp}
              </span>
              <span className="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/75 to-transparent" />
            </span>
            <span className="mt-[3px] block truncate text-[10px] font-bold leading-tight text-white/90">
              {ar ? g.titleAr : g.titleEn}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A section title with the small chevron the reference puts after every one. */
export function SectionHead({ title, href }: { title: string; href?: string }) {
  const body = (
    <span className="flex items-center gap-1 text-[13px] font-black text-white">
      <span className="inline-block h-[10px] w-[3px] rounded-sm bg-[#7eac2f]" />
      {title}
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-white/50 rtl:rotate-180">
        <path d="m9 5 7 7-7 7" />
      </svg>
    </span>
  );
  return (
    <div className="mb-1.5 flex items-center justify-between">
      {href ? <Link href={href}>{body}</Link> : body}
    </div>
  );
}
