import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok, readJson } from '@/lib/http';
import { createPlaylist, listPlaylists, playlistSchema } from '@/lib/creator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const lists = await listPlaylists(user.id, user.id);
    return ok({ playlists: lists.map((p) => ({ id: p.id, title: p.title, description: p.description, visibility: p.visibility, itemCount: p.itemCount, coverUrl: p.coverUrl, updatedAt: p.updatedAt.toISOString() })) });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`playlist-create:${user.id}`, 20, 86400);
    const input = playlistSchema.parse(await readJson(req));
    const p = await createPlaylist(user.id, input);
    return ok({ playlist: { id: p.id, title: p.title, visibility: p.visibility } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
