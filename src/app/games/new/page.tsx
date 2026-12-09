import { getCurrentUser } from '@/lib/auth';
import { loadLibrary, favouriteSlugs } from '@/lib/games/data';
import { GameGrid } from '@/components/games/GameGrid';
import { LibraryNav } from '@/components/games/LibraryNav';

export const dynamic = 'force-dynamic';

export default async function NewGamesPage() {
  const me = await getCurrentUser().catch(() => null);
  const [games, favs] = await Promise.all([loadLibrary({ onlyNew: true }), me ? favouriteSlugs(me.id) : []]);
  return (
    <div className="space-y-5">
      <h1 className="heading">ألعاب جديدة</h1>
      <LibraryNav active="/games/new" />
      <GameGrid games={games} favourites={new Set(favs)} signedIn={!!me} empty="لا توجد ألعاب مضافة في آخر 14 يومًا." />
    </div>
  );
}
