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
  // Whole rows only: a lone tile at the end of a row reads as a fault.
  const shown = games.length >= 6 ? games.slice(0, Math.floor(games.length / 6) * 6) : games;
  return (
    <ul className="grid grid-cols-6 gap-[6px]">
      {shown.map((g) => (
        <li key={g.slug}>
          <Link href={`/v5/casino/${g.slug}`} className="group block">
            <span className="relative block aspect-[3/4] overflow-hidden rounded-md bg-[#1b3350]">
              {tileArt(g.slug) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tileArt(g.slug) as string} alt="" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <GameArt slug={g.slug} className="absolute inset-0 h-full w-full object-cover" />
              )}
              <span className="absolute start-0 top-0 m-[3px] rounded-sm bg-[#7eac2f] px-1 text-[7px] font-black leading-[11px] text-white">
                {g.rtp}
              </span>
              <span className="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/75 to-transparent" />
            </span>
            <span className="mt-[3px] block min-h-[24px] text-[9px] font-bold leading-[11px] text-white/90 [display:-webkit-box] [-webkit-line-clamp:2] [-webkit-box-orient:vertical] overflow-hidden">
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
    <span className="flex items-center gap-1 text-[16px] font-bold text-white">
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

/**
 * The promo strip the reference keeps between rows: a blue card, one line of
 * copy and a green action. House promotions only, nothing sold.
 */
export function PromoStrip({
  title,
  line,
  cta,
  href
}: {
  title: string;
  line: string;
  cta: string;
  href: string;
}) {
  return (
    <section className="overflow-hidden rounded-md bg-[linear-gradient(135deg,#014d8d_0%,#205583_60%,#1d4268_100%)] p-3">
      <p className="text-[13px] font-black leading-tight text-white">{title}</p>
      <p className="mt-0.5 text-[10px] leading-relaxed text-white/75">{line}</p>
      <Link href={href} className="mt-2 inline-block rounded-md bg-[#7eac2f] px-4 py-1.5 text-[11px] font-black text-white">
        {cta}
      </Link>
    </section>
  );
}
