import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok, readJson } from '@/lib/http';
import { toggleFavorite, listFavorites, favoriteSchema, FAVORITE_KINDS, type FavoriteKind } from '@/lib/library';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const raw = new URL(req.url).searchParams.get('kind');
    const kind = (FAVORITE_KINDS as readonly string[]).includes(raw || '') ? (raw as FavoriteKind) : undefined;
    const items = await listFavorites(user.id, kind);
    return ok({
      items: items.map((i) => ({ id: i.id, kind: i.kind, targetId: i.targetId, title: i.title, href: i.href, createdAt: i.createdAt.toISOString() }))
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`favorite:${user.id}`, 120, 3600);
    const input = favoriteSchema.parse(await readJson(req));
    return ok(await toggleFavorite(user.id, input));
  } catch (e) {
    return handleError(e);
  }
}
