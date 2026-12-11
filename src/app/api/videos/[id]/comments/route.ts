import { prisma } from '@/lib/db';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { commentSchema } from '@/lib/validation';
import { awardPoints, POINTS_RULES } from '@/lib/points';
import { notify } from '@/lib/notify';
import { checkRateLimit } from '@/lib/rate-limit';
import { assertUgcTerms } from '@/lib/ugc-terms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

export async function GET(req: Request, { params }: Params) {
  try {
    const url = new URL(req.url);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 30)));
    const comments = await prisma.comment.findMany({
      where: { videoId: params.id, hidden: false, parentId: null },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        user: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } },
        replies: {
          where: { hidden: false },
          take: 5,
          orderBy: { createdAt: 'asc' },
          include: {
            user: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
          }
        }
      }
    });
    return ok({ items: comments });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    // Google Play build: content rules must be accepted before posting.
    await assertUgcTerms(user.id);
    await checkRateLimit(`comment:${user.id}`, 20, 300);
    const video = await prisma.video.findUnique({ where: { id: params.id } });
    if (!video || video.status !== 'PUBLISHED') throw new ApiError(404, 'الفيديو غير موجود', 'NOT_FOUND');
    if (!video.allowComments) throw new ApiError(403, 'التعليقات مغلقة على هذا الفيديو', 'COMMENTS_DISABLED');

    const body = commentSchema.parse(await readJson(req));
    const comment = await prisma.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: { videoId: video.id, userId: user.id, body: body.body, parentId: body.parentId },
        include: {
          user: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
        }
      });
      await tx.video.update({ where: { id: video.id }, data: { commentCount: { increment: 1 } } });
      return created;
    });

    if (video.authorId !== user.id) {
      await Promise.all([
        notify({
          userId: video.authorId,
          type: 'COMMENT',
          title: `علّق ${user.username} على فيديوك`,
          body: body.body.slice(0, 120),
          link: `/v/${video.id}`
        }),
        awardPoints({
          userId: video.authorId,
          amount: POINTS_RULES.COMMENT_RECEIVED,
          reason: 'COMMENT_RECEIVED',
          refType: 'comment',
          refId: comment.id,
          idempotencyKey: `comment-received:${comment.id}`
        }).catch(() => null)
      ]);
    }

    return ok({ comment }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
