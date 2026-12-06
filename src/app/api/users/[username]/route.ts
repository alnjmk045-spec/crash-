import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { ok, handleError, ApiError } from '@/lib/http';
import { videoInclude, decorateForViewer, PUBLIC_AUTHOR } from '@/lib/videos';
import { pointsToNextLevel } from '@/lib/points';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { username: string } };

export async function GET(_req: Request, { params }: Params) {
  try {
    const viewer = await getCurrentUser();
    const user = await prisma.user.findUnique({
      where: { username: params.username },
      include: { profile: true, _count: { select: { videos: true, followsTo: true, followsFrom: true } } }
    });
    if (!user || user.status === 'DELETED') throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');

    const isMe = viewer?.id === user.id;
    const [videos, isFollowing, totalLikes] = await Promise.all([
      prisma.video.findMany({
        where: {
          authorId: user.id,
          status: 'PUBLISHED',
          ...(isMe ? {} : { visibility: 'PUBLIC', author: PUBLIC_AUTHOR })
        },
        include: videoInclude,
        orderBy: { publishedAt: 'desc' },
        take: 24
      }),
      viewer
        ? prisma.follow.findUnique({
            where: { followerId_followingId: { followerId: viewer.id, followingId: user.id } }
          })
        : null,
      prisma.video.aggregate({ where: { authorId: user.id, status: 'PUBLISHED' }, _sum: { likeCount: true, viewCount: true } })
    ]);

    return ok({
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        verified: user.verified,
        verifiedAt: user.verifiedAt,
        isRoot: user.isRoot,
        createdAt: user.createdAt,
        pointsBalance: user.pointsBalance,
        level: pointsToNextLevel(user.pointsBalance),
        profile: user.profile,
        counts: {
          videos: user._count.videos,
          followers: user._count.followsTo,
          following: user._count.followsFrom,
          likes: totalLikes._sum.likeCount ?? 0,
          views: totalLikes._sum.viewCount ?? 0
        },
        isFollowing: Boolean(isFollowing),
        isMe
      },
      videos: await decorateForViewer(videos, viewer?.id)
    });
  } catch (e) {
    return handleError(e);
  }
}
