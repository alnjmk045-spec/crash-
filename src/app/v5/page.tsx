import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { memberBalances } from '@/lib/v5/balance';
import { V5_GAMES, V5_GAME_COUNT } from '@/lib/v5/games';
import { FloorHero, Rail, CategoryChips, WinnersStrip } from '@/components/v5/Floor';
import { floorSignals } from '@/lib/v5/floor-data';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * The floor carries only games whose board has a real stage. A tile is cheap;
 * a board that does nothing is what gets rejected. The rest stay on /v5/play.
 */
const NEW_RAIL = new Set(['coin-flip', 'scratch-cards', 'color-prediction', 'aviator']);
const POPULAR_RAIL = new Set(['aviator', 'keno', 'dice']);
const TABLE_RAIL = new Set(['sic-bo', 'baccarat']);

export default async function V5Home() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  const balances = me ? await memberBalances(me.id) : null;
  const signals = await floorSignals();

  const arcade = V5_GAMES.filter((g) => NEW_RAIL.has(g.slug));
  const popular = V5_GAMES.filter((g) => POPULAR_RAIL.has(g.slug));
  const tables = V5_GAMES.filter((g) => TABLE_RAIL.has(g.slug));
  const featured = V5_GAMES.find((g) => g.slug === 'aviator') ?? V5_GAMES[0];

  return (
    <div className="space-y-5">
      {/* The pinned header already carries both balances. Repeating them in a
          card under it, with a second gold Play button beside the hero's own,
          read as two headers and two actions on one screen. */}
      {balances ? null : (
        <p className="text-center text-sm text-white/60">
          {ar ? 'ادخل عشان تلعب وتحفظ نقاطك.' : 'Sign in to play and keep your points.'}
        </p>
      )}

      <FloorHero
        lang={lang}
        playHref={`/v5/casino/${featured.slug}`}
        featured={featured}
        /* The badge quotes the real catalogue, not the four games this screen
           happens to stage: the floor says 8 while /v5/play lists 25. */
        badge={ar ? `${V5_GAME_COUNT} لعبة` : `${V5_GAME_COUNT} games`}
      />

      <WinnersStrip rows={signals.winners} lang={lang} />

      <CategoryChips
        lang={lang}
        groups={[
          { key: 'new', label: ar ? 'جديد' : 'New', href: '/v5/play#new' },
          { key: 'quick', label: ar ? 'ألعاب سريعة' : 'Quick', href: '/v5/play#quick' },
          { key: 'tables', label: ar ? 'طاولات' : 'Tables', href: '/v5/play#tables' },
          { key: 'all', label: ar ? 'كل الألعاب' : 'All games', href: '/v5/play' }
        ]}
      />

      <Rail title={ar ? 'وصل حديثًا' : 'New on the floor'} games={arcade} lang={lang} href="/v5/play#new" live={signals.live} />
      <Rail title={ar ? 'الأكثر لعبًا' : 'Most played'} games={popular} lang={lang} href="/v5/play" live={signals.live} />
      <Rail title={ar ? 'طاولات' : 'Tables'} games={tables} lang={lang} href="/v5/play#tables" live={signals.live} />

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
        <h2 className="text-sm font-bold text-white/80">{ar ? 'قبل ما تبدأ' : 'Before you start'}</h2>
        <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-white/50">
          <li>{ar ? 'بتلعب بالنقاط الترفيهية، ولو خلصت فيه تعبئة مجانية كل يوم.' : 'You play with play points, and there is a free refill every day.'}</li>
          <li>{ar ? 'النقاط الترفيهية مبتتحولش لفلوس، ومفيش سحب.' : 'Play points never turn into money, and there is no cash out.'}</li>
          <li>{ar ? 'الشحن متوقف حاليًا.' : 'Top up is paused for now.'}</li>
        </ul>
      </section>

      <nav className="flex items-center justify-center gap-4 pb-2 text-[11px] text-white/35">
        <Link href="/v5/about">{ar ? 'إيه المنصة دي' : 'What this is'}</Link>
        <Link href="/v5/terms">{ar ? 'الشروط' : 'Terms'}</Link>
      </nav>
    </div>
  );
}
