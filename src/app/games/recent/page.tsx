import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { loadLibrary, favouriteSlugs, loadSessions } from '@/lib/games/data';
import { recentlyPlayed } from '@/lib/games/library';
import { GameGrid } from '@/components/games/GameGrid';
import { LibraryNav } from '@/components/games/LibraryNav';

export const dynamic = 'force-dynamic';

export default async function RecentPage() {
  const me = await getCurrentUser().catch(() => null);
  if (!me) {
    return (
      <div className="space-y-5">
        <h1 className="heading">آخر ما لعبت</h1>
        <LibraryNav active="/games/recent" />
        <p className="muted text-sm">
          سجّل الدخول لترى آخر ألعابك. <Link className="text-gold-300" href="/login">تسجيل الدخول</Link>
        </p>
      </div>
    );
  }
  const [sessions, favs] = await Promise.all([loadSessions(me.id), favouriteSlugs(me.id)]);
  const recent = recentlyPlayed(sessions, 12);
  const order = recent.map((r) => r.slug);
  const library = order.length ? await loadLibrary({ slugs: order }) : [];
  const games = order.map((s) => library.find((g) => g.slug === s)).filter((g): g is NonNullable<typeof g> => !!g);
  return (
    <div className="space-y-5">
      <h1 className="heading">آخر ما لعبت</h1>
      <LibraryNav active="/games/recent" />
      <GameGrid games={games} favourites={new Set(favs)} signedIn empty="لم تلعب أي لعبة بعد." />
    </div>
  );
}
