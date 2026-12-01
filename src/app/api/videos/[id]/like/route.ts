import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, ApiError } from '@/lib/http';
import { awardPoints, POINTS_RULES, isPrismaUniqueError } from '@/lib/points';
import { notify } from '@/lib/notify';

export const runtime = 'nodejs';

type Params = { params: { id: string } };

export async function POST(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    await checkRateLimit(`videos-id-like:${user.id}`, 120, 60);
    const video = await prisma.video.findUnique({ where: { id: params.id } });
    if (!video || video.status !== 'PUBLISHED') throw new ApiError(404, 'الفيديو غير موجود', 'NOT_FOUND');

    const existing = await prisma.like.findUnique({
      where: { userId_videoId: { userId: user.id, videoId: video.id } }
    });

    if (existing) {
      await prisma.$transaction([
        prisma.like.delete({ where: { id: existing.id } }),
        prisma.video.update({ where: { id: video.id }, data: { likeCount: { decrement: 1 } } })
      ]);
      return ok({ liked: false });
    }

    try {
      await prisma.$transaction([
        prisma.like.create({ data: { userId: user.id, videoId: video.id } }),
        prisma.video.update({ where: { id: video.id }, data: { likeCount: { increment: 1 } } })
      ]);
    } catch (e) {
      if (isPrismaUniqueError(e)) return ok({ liked: true, duplicate: true });
      throw e;
    }

    if (video.authorId !== user.id) {
      await Promise.all([
        notify({
          userId: video.authorId,
          type: 'LIKE',
          title: `أعجب ${user.username} بفيديوك`,
          link: `/v/${video.id}`
        }),
        awardPoints({
          userId: video.authorId,
          amount: POINTS_RULES.VIDEO_LIKE_RECEIVED,
          reason: 'VIDEO_LIKE_RECEIVED',
          refType: 'video',
          refId: video.id,
          idempotencyKey: `like-received:${video.id}:${user.id}`
        }).catch(() => null)
      ]);
    }

    return ok({ liked: true });
  } catch (e) {
    return handleError(e);
  }
}
