import { requireUser } from '@/lib/auth';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { getPlaylist, deletePlaylist, playlistPatchSchema } from '@/lib/creator';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser().catch(() => null);
    const playlist = await getPlaylist(params.id, user?.id ?? null);
    return ok({
      playlist: {
        id: playlist.id,
        title: playlist.title,
        description: playlist.description,
        visibility: playlist.visibility,
        itemCount: playlist.itemCount,
        owner: { username: playlist.owner.username, displayName: playlist.owner.profile?.displayName || playlist.owner.username },
        isOwner: user?.id === playlist.ownerId,
        items: playlist.items.map((i) => ({
          videoId: i.video.id,
          title: i.video.title || i.video.caption.slice(0, 80),
          thumbnailUrl: i.video.thumbnailUrl,
          durationSec: i.video.durationSec,
          viewCount: i.video.viewCount,
          status: i.video.status
        }))
      }
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const patch = playlistPatchSchema.parse(await readJson(req));
    const existing = await prisma.playlist.findUnique({ where: { id: params.id }, select: { ownerId: true } });
    if (!existing) throw new ApiError(404, 'القائمة غير موجودة / Playlist not found', 'PLAYLIST_NOT_FOUND');
    if (existing.ownerId !== user.id) throw new ApiError(403, 'القائمة ليست لك / Not your playlist', 'FORBIDDEN');
    const updated = await prisma.playlist.update({
      where: { id: params.id },
      data: {
        title: patch.title,
        description: patch.description === undefined ? undefined : patch.description || null,
        visibility: patch.visibility
      }
    });
    return ok({ playlist: { id: updated.id, title: updated.title, visibility: updated.visibility } });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    return ok(await deletePlaylist(params.id, user.id));
  } catch (e) {
    return handleError(e);
  }
}
