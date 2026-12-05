import { ok, handleError } from '@/lib/http';
import { getCurrentUser } from '@/lib/auth';
import { loadLibrary, favouriteSlugs } from '@/lib/games/data';
import { favouritesFirst, isLibraryCategory, LIBRARY_CATEGORIES } from '@/lib/games/library';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Games library: ?category=arcade&q=snake&new=1. Favourites float to the top for a signed-in member. */
export async function GET(req: Request) {
  try {
    const p = new URL(req.url).searchParams;
    const category = p.get('category');
    const games = await loadLibrary({
      category: isLibraryCategory(category) ? category : undefined,
      q: (p.get('q') ?? '').slice(0, 80),
      onlyNew: p.get('new') === '1'
    });
    const me = await getCurrentUser().catch(() => null);
    const favs = me ? await favouriteSlugs(me.id) : [];
    const favSet = new Set(favs);
    return ok({
      categories: LIBRARY_CATEGORIES,
      games: favouritesFirst(games, favSet).map((g) => ({ ...g, favourite: favSet.has(g.slug) })),
      total: games.length
    });
  } catch (e) {
    return handleError(e);
  }
}
