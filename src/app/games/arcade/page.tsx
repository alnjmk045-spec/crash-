import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { loadLibrary, favouriteSlugs } from '@/lib/games/data';
import { GameGrid } from '@/components/games/GameGrid';
import { LibraryNav } from '@/components/games/LibraryNav';
import { ARCADE_GAMES_ENABLED } from '@/lib/feature-flags';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الأركيد' };

/**
 * The arcade library.
 *
 * The engines and their catalogue rows already ship; this is the shelf they
 * were missing. It sits behind the same kill switch as the arcade games
 * themselves, so it can never show a card that leads to a 404: when
 * ARCADE_GAMES_ENABLED is off this page does not exist, and when it is on the
 * loader returns exactly the rows the games route will open.
 */
export default async function ArcadeLibraryPage() {
  if (!ARCADE_GAMES_ENABLED) notFound();

  const me = await getCurrentUser().catch(() => null);
  const [games, favs] = await Promise.all([
    loadLibrary({ category: 'arcade' }),
    me ? favouriteSlugs(me.id).catch(() => []) : []
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="heading">الأركيد</h1>
        <p className="muted mt-1 text-sm">
          ألعاب سريعة داخل المتصفح: سرعة، ذكاء، وألغاز. كل نتيجة تُحسب على الخادم من الجلسة، والنقاط تُصرف من
          رصيد الألعاب لا من رصيد الكازينو.
        </p>
      </div>
      <LibraryNav active="/games/arcade" />
      <p className="text-xs text-white/40">
        {games.length === 0
          ? 'لا توجد ألعاب أركيد منشورة الآن.'
          : `${games.length} لعبة متاحة الآن.`}
      </p>
      <GameGrid
        games={games}
        favourites={new Set(favs)}
        signedIn={!!me}
        empty="لا توجد ألعاب أركيد منشورة الآن — القسم هيفتح أول ما تُنشر أول لعبة."
      />
    </div>
  );
}
