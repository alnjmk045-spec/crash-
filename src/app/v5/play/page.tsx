import { cookies } from 'next/headers';
import { V5_GAMES, V5_GAME_COUNT } from '@/lib/v5/games';
import { Rail, CategoryChips, FloorHero, WinnersStrip } from '@/components/v5/Floor';
import { floorSignals } from '@/lib/v5/floor-data';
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
    <div className="space-y-5">
      {/* The picture, the name and the Play button are one game: the hero used
          to name one game and open another. */}
      <FloorHero
        lang={lang}
        playHref={`/v5/casino/${featured.slug}`}
        featured={featured}
        badge={ar ? `${V5_GAME_COUNT} لعبة` : `${V5_GAME_COUNT} games`}
      />

      <WinnersStrip rows={signals.winners} lang={lang} />

      <CategoryChips
        lang={lang}
        groups={[
          { key: 'all', label: ar ? 'الكل' : 'All', href: '#floor' },
          { key: 'new', label: ar ? 'جديد' : 'New', href: '#new' },
          { key: 'quick', label: ar ? 'ألعاب سريعة' : 'Quick', href: '#quick' },
          { key: 'tables', label: ar ? 'طاولات' : 'Tables', href: '#tables' },
          { key: 'reels', label: ar ? 'بكرات' : 'Reels', href: '#reels' }
        ]}
      />

      <div id="new" />
      <Rail title={ar ? 'وصل حديثًا' : 'New on the floor'} games={arcade} lang={lang} live={signals.live} />

      <div id="quick" />
      <Rail title={ar ? 'ألعاب سريعة' : 'Quick games'} games={quick} lang={lang} live={signals.live} />

      <div id="tables" />
      <Rail title={ar ? 'طاولات وبكرات' : 'Tables and cards'} games={tables} lang={lang} live={signals.live} />

      <div id="reels" />
      <Rail title={ar ? 'بكرات' : 'Reels'} games={reels} lang={lang} live={signals.live} />

      <div id="floor" />
      <section>
        <h2 className="mb-2 flex items-center gap-2 text-[13px] font-black text-white">
          <span className="inline-block h-3 w-1 rounded-full bg-gradient-to-b from-amber-300 to-yellow-600" />
          {ar ? 'كل الألعاب' : 'Every game'}
        </h2>
        <ul className="grid grid-cols-3 gap-2">
          {everything.map((g) => (
            <li key={g.slug}>
              <a
                href={`/v5/casino/${g.slug}`}
                className="block rounded-xl border border-white/10 bg-white/[0.03] px-2 py-2 text-center"
              >
                <span className="text-xl">{g.icon}</span>
                <span className="mt-1 block truncate text-[10px] font-bold text-white/80">{ar ? g.titleAr : g.titleEn}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <p className="pb-2 text-center text-[10px] text-white/30">
        {ar ? 'نقاط ترفيهية للعب فقط · لا قيمة نقدية · +18' : 'Entertainment points only · no cash value · 18+'}
      </p>
    </div>
  );
}
