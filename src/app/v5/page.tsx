import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { V5_GAMES, V5_GAME_COUNT } from '@/lib/v5/games';
import { DenseGrid, SectionHead } from '@/components/v5/Dense';
import { TournamentCard } from '@/components/v5/TournamentCard';
import { WinnersStrip } from '@/components/v5/Floor';
import { floorSignals } from '@/lib/v5/floor-data';
import { tileArt } from '@/lib/v5/art';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * Six tiles to a row on the phone, so every rail here is written out as six
 * slugs. A rail built from four slugs left a four-wide row with a chopped name
 * under the last tile (Kareem, 1 Jan); a short rail is a broken row, not a row.
 */
const NEW_RAIL = ['coin-flip', 'scratch-cards', 'color-prediction', 'aviator', 'dice', 'limbo'];
const POPULAR_RAIL = ['crash', 'keno', 'plinko', 'mines', 'lucky-wheel', 'dragon-tiger'];
const TABLE_RAIL = ['sic-bo', 'baccarat', 'european-roulette', 'blackjack', 'american-roulette', 'texas-holdem'];

/** Registry order is not rail order: keep the order written above. */
function rail(slugs: string[]) {
  return slugs
    .map((slug) => V5_GAMES.find((g) => g.slug === slug))
    .filter((g): g is (typeof V5_GAMES)[number] => Boolean(g));
}

/**
 * Home, in the shape Kareem picked on 31 Dec: a promo card at the top, then
 * tight rows of small tiles with a chevron after every section title.
 */
export default async function V5Home() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  const signals = await floorSignals();

  const arcade = rail(NEW_RAIL);
  const popular = rail(POPULAR_RAIL);
  const tables = rail(TABLE_RAIL);
  const featured = V5_GAMES.find((g) => g.slug === 'aviator') ?? V5_GAMES[0];

  return (
    <div className="space-y-3">
      <section className="relative overflow-hidden rounded-md">
        <div className="relative aspect-[16/10] w-full">
          {tileArt(featured.slug) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tileArt(featured.slug) as string} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : null}
          <div className="absolute inset-0 bg-[linear-gradient(270deg,rgba(1,25,48,.97)_0%,rgba(1,25,48,.82)_45%,rgba(1,25,48,.35)_100%)]" />
          <div className="absolute inset-0 flex flex-col justify-center gap-1.5 p-3">
            <span className="text-[9px] font-bold uppercase tracking-wide text-white/75">
              {ar ? `${V5_GAME_COUNT} لعبة · نقاط فقط` : `${V5_GAME_COUNT} games · points only`}
            </span>
            <p className="text-[19px] font-black leading-tight text-white">{ar ? featured.titleAr : featured.titleEn}</p>
            <p className="text-[10px] text-white/70">{ar ? `عائد ${featured.rtp}` : `RTP ${featured.rtp}`}</p>
            <Link
              href={`/v5/casino/${featured.slug}`}
              className="mt-1 w-fit rounded-md bg-[#7eac2f] px-5 py-1.5 text-[12px] font-black text-white"
            >
              {ar ? 'العب' : 'Play'}
            </Link>
          </div>
        </div>
      </section>

      {me ? null : (
        <Link href="/login?next=/v5" className="block rounded-md bg-[#205583] px-3 py-2 text-center text-[11px] font-bold text-white">
          {ar ? 'ادخل عشان تلعب وتحفظ نقاطك' : 'Sign in to play and keep your points'}
        </Link>
      )}

      <section>
        <SectionHead title={ar ? 'وصل حديثًا' : 'New'} href="/v5/play" />
        <DenseGrid games={arcade} lang={lang} />
      </section>

      <TournamentCard
        art={tileArt(featured.slug) ?? undefined}
        prize={ar ? 'الجائزة: 500,000 نقطة' : 'Prize: 500,000 points'}
        title={ar ? 'بطولة أفياتور الأسبوعية' : 'Aviator weekly tournament'}
        line={ar ? 'أعلى مضاعف على أفياتور خلال الأسبوع ياخد الجائزة، واللوحة بتتحدث مع كل جولة.' : 'The highest Aviator multiplier this week takes the prize; the board updates every round.'}
        primary={ar ? 'اعرف أكتر' : 'Find out more'}
        primaryHref="/v5/play"
        secondary={ar ? 'شارك' : 'Take part'}
        secondaryHref="/v5/casino/aviator"
        ar={ar}
      />

      <section>
        <SectionHead title={ar ? 'الأكثر لعبًا' : 'Popular'} href="/v5/play" />
        <DenseGrid games={popular} lang={lang} />
      </section>

      <section>
        <SectionHead title={ar ? 'طاولات' : 'Tables'} href="/v5/play#tables" />
        <DenseGrid games={tables} lang={lang} />
      </section>

      <WinnersStrip rows={signals.winners} lang={lang} />

      <p className="pb-1 text-center text-[9px] text-white/35">
        {ar ? 'نقاط ترفيهية للعب فقط · لا قيمة نقدية · +18' : 'Entertainment points only · no cash value · 18+'}
      </p>
    </div>
  );
}
