import Link from 'next/link';
import { cookies } from 'next/headers';
import { V5_GAMES, V5_GAME_COUNT } from '@/lib/v5/games';
import { DenseGrid, SectionHead } from '@/components/v5/Dense';
import { TournamentCard } from '@/components/v5/TournamentCard';
import { floorSignals } from '@/lib/v5/floor-data';
import { tileArt } from '@/lib/v5/art';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

const ARCADE = new Set(['coin-flip', 'andar-bahar', 'teen-patti', 'scratch-cards', 'color-prediction', 'aviator', 'dice']);
const TABLES = new Set([
  'european-roulette',
  'american-roulette',
  'blackjack',
  'baccarat',
  'texas-holdem',
  'sic-bo',
  'keno',
  'teen-patti',
  'andar-bahar',
  'dragon-tiger'
]);

/**
 * The floor, in the shape Kareem picked on 31 Dec: one promo card, then rows of
 * small tiles four to a line, each row headed by its title and a chevron.
 */
export default async function V5Play() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const signals = await floorSignals();

  const arcade = V5_GAMES.filter((g) => ARCADE.has(g.slug));
  const tables = V5_GAMES.filter((g) => TABLES.has(g.slug));
  const quick = V5_GAMES.filter((g) => g.category === 'modern' && !ARCADE.has(g.slug));
  const reels = V5_GAMES.filter((g) => ['slots', 'olympus', 'crystal'].includes(g.slug));
  const grouped = [...arcade, ...quick, ...tables, ...reels].filter(
    (g, i, all) => all.findIndex((x) => x.slug === g.slug) === i
  );
  /* Every game in the registry gets a tile. A game that no rail claims still
     lands here instead of disappearing from the floor. */
  const everything = [...grouped, ...V5_GAMES.filter((g) => !grouped.some((x) => x.slug === g.slug))];
  const featured = arcade[5] ?? arcade[0] ?? V5_GAMES[0];

  return (
    <div className="space-y-3">
      <section className="relative overflow-hidden rounded-md">
        <div className="relative aspect-[16/9] w-full">
          {tileArt(featured.slug) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tileArt(featured.slug) as string} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : null}
          <div className="absolute inset-0 bg-[linear-gradient(270deg,rgba(1,25,48,.97)_0%,rgba(1,25,48,.82)_45%,rgba(1,25,48,.35)_100%)]" />
          <div className="absolute inset-0 flex flex-col justify-center gap-1.5 p-3">
            <span className="text-[9px] font-bold uppercase tracking-wide text-white/75">
              {ar ? `الأكثر لعبًا · ${V5_GAME_COUNT} لعبة` : `Top pick · ${V5_GAME_COUNT} games`}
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

      <section>
        <SectionHead title={ar ? 'وصل حديثًا' : 'New'} />
        <DenseGrid games={arcade} lang={lang} />
      </section>

      <TournamentCard
        art={tileArt('crash') ?? undefined}
        prize={ar ? 'الجائزة: 250,000 نقطة' : 'Prize: 250,000 points'}
        title={ar ? 'تحدي الأسبوع: أعلى مضاعف' : 'This week: highest multiplier'}
        line={ar ? 'اللي يوصل أعلى مضاعف على كراش أو ليمبو يتصدر لوحة الأسبوع.' : 'The highest multiplier on Crash or Limbo tops the weekly board.'}
        primary={ar ? 'اعرف أكتر' : 'Find out more'}
        primaryHref="/v5/activity"
        secondary={ar ? 'شارك' : 'Take part'}
        secondaryHref="/v5/casino/crash"
        ar={ar}
      />

      <section>
        <SectionHead title={ar ? 'ألعاب سريعة' : 'Quick games'} />
        <DenseGrid games={quick} lang={lang} />
      </section>

      <section id="tables">
        <SectionHead title={ar ? 'طاولات وبكرات' : 'Tables'} />
        <DenseGrid games={tables} lang={lang} />
      </section>

      <section>
        <SectionHead title={ar ? 'بكرات' : 'Reels'} />
        <DenseGrid games={reels} lang={lang} />
      </section>

      <section id="new">
        <SectionHead title={ar ? 'كل الألعاب' : 'Every game'} />
        <DenseGrid games={everything} lang={lang} />
      </section>

      <p className="pb-1 pt-1 text-center text-[9px] text-white/35">
        {ar ? 'نقاط ترفيهية للعب فقط · لا قيمة نقدية · +18' : 'Entertainment points only · no cash value · 18+'}
      </p>
    </div>
  );
}
