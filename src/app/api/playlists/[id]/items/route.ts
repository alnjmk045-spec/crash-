import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok, readJson } from '@/lib/http';
import { addPlaylistItem, removePlaylistItem, playlistItemSchema } from '@/lib/creator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    await checkRateLimit(`playlist-item:${user.id}`, 200, 3600);
    const { videoId } = playlistItemSchema.parse(await readJson(req));
    return ok(await addPlaylistItem(params.id, user.id, videoId));
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const { videoId } = playlistItemSchema.parse(await readJson(req));
    return ok(await removePlaylistItem(params.id, user.id, videoId));
  } catch (e) {
    return handleError(e);
  }
}
