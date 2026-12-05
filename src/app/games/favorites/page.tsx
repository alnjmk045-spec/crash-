import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { loadLibrary, favouriteSlugs } from '@/lib/games/data';
import { GameGrid } from '@/components/games/GameGrid';
import { LibraryNav } from '@/components/games/LibraryNav';

export const dynamic = 'force-dynamic';

export default async function FavouritesPage() {
  const me = await getCurrentUser().catch(() => null);
  if (!me) {
    return (
      <div className="space-y-5">
        <h1 className="heading">المفضلة</h1>
        <LibraryNav active="/games/favorites" />
        <p className="muted text-sm">
          سجّل الدخول لحفظ ألعابك المفضلة. <Link className="text-gold-300" href="/login">تسجيل الدخول</Link>
        </p>
      </div>
    );
  }
  const slugs = await favouriteSlugs(me.id);
  const games = slugs.length ? await loadLibrary({ slugs }) : [];
  return (
    <div className="space-y-5">
      <h1 className="heading">المفضلة</h1>
      <LibraryNav active="/games/favorites" />
      <GameGrid games={games} favourites={new Set(slugs)} signedIn empty="لم تضف أي لعبة للمفضلة بعد. اضغط ☆ على أي لعبة." />
    </div>
  );
}
