import { getCurrentUser, requireUser } from '@/lib/auth';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { prisma } from '@/lib/db';
import { getPostForViewer, serializePost, removePost, isStaffModerator, canModerateSpace } from '@/lib/community';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({ body: z.string().trim().min(2).max(4000), title: z.string().trim().max(120).optional().or(z.literal('')) });

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const me = await getCurrentUser().catch(() => null);
    const post = await getPostForViewer(params.id, me?.id);
    const liked = me ? Boolean(await prisma.postLike.findUnique({ where: { postId_userId: { postId: post.id, userId: me.id } } })) : false;
    return ok({ post: serializePost(post, liked) });
  } catch (e) {
    return handleError(e);
  }
}

/** The author edits their own post; nobody else can rewrite someone's words. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const input = patchSchema.parse(await readJson(req));
    const post = await prisma.post.findUnique({ where: { id: params.id }, select: { id: true, authorId: true } });
    if (!post) throw new ApiError(404, 'المنشور غير موجود / Post not found', 'POST_NOT_FOUND');
    if (post.authorId !== user.id) throw new ApiError(403, 'لا تملك تعديل هذا المنشور / Not your post', 'FORBIDDEN');
    const updated = await prisma.post.update({
      where: { id: params.id },
      data: { body: input.body, title: input.title ? input.title : null }
    });
    const full = await getPostForViewer(updated.id, user.id);
    return ok({ post: serializePost(full) });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const post = await prisma.post.findUnique({ where: { id: params.id }, select: { id: true, spaceId: true } });
    let spaceModerator = false;
    if (post?.spaceId) {
      const space = await prisma.communitySpace.findUnique({ where: { id: post.spaceId }, select: { ownerId: true } });
      const member = await prisma.spaceMember.findUnique({ where: { spaceId_userId: { spaceId: post.spaceId, userId: user.id } } });
      spaceModerator = canModerateSpace({
        viewerId: user.id,
        ownerId: space?.ownerId || '',
        memberRole: (member?.role as 'MEMBER' | 'MODERATOR' | 'OWNER' | undefined) ?? null
      });
    }
    const staff = await isStaffModerator(user.id);
    return ok(await removePost(params.id, { id: user.id, canModerate: spaceModerator || staff }));
  } catch (e) {
    return handleError(e);
  }
}
