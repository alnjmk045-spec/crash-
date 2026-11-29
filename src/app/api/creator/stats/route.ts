import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { earningsSummary } from '@/lib/earnings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const [videos, agg, followers, summary, earnings, violations] = await Promise.all([
      prisma.video.findMany({
        where: { authorId: user.id, status: { not: 'DELETED' } },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          caption: true,
          thumbnailUrl: true,
          status: true,
          visibility: true,
          viewCount: true,
          qualifiedViews: true,
          likeCount: true,
          commentCount: true,
          createdAt: true
        }
      }),
      prisma.video.aggregate({
        where: { authorId: user.id, status: 'PUBLISHED' },
        _sum: { viewCount: true, qualifiedViews: true, likeCount: true, commentCount: true }
      }),
      prisma.follow.count({ where: { followingId: user.id } }),
      earningsSummary(user.id),
      prisma.earningsLedger.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 30 }),
      prisma.notification.findMany({ where: { userId: user.id, type: 'VIDEO_STATUS' }, orderBy: { createdAt: 'desc' }, take: 10 })
    ]);

    const watchSeconds = await prisma.viewEvent.aggregate({
      where: { video: { authorId: user.id } },
      _sum: { watchedSeconds: true }
    });

    return ok({
      totals: {
        videos: videos.length,
        views: agg._sum.viewCount ?? 0,
        qualifiedViews: agg._sum.qualifiedViews ?? 0,
        likes: agg._sum.likeCount ?? 0,
        comments: agg._sum.commentCount ?? 0,
        followers,
        watchSeconds: watchSeconds._sum.watchedSeconds ?? 0
      },
      videos,
      earnings: summary,
      ledger: earnings,
      violations
    });
  } catch (e) {
    return handleError(e);
  }
}
