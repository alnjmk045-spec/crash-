import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { videoInclude, decorateForViewer, PUBLIC_AUTHOR } from '@/lib/videos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Following feed: videos from creators the user follows + their own. */
export async function GET(req: Request) {
  try {
    const me = await requireUser();
    const url = new URL(req.url);
    const limit = Math.min(30, Math.max(1, Number(url.searchParams.get('limit') || 12)));
    const following = await prisma.follow.findMany({ where: { followerId: me.id }, select: { followingId: true } });
    const authorIds = [...following.map((f) => f.followingId), me.id];

    const videos = await prisma.video.findMany({
      where: {
        status: 'PUBLISHED',
        authorId: { in: authorIds },
        author: PUBLIC_AUTHOR,
        OR: [{ visibility: 'PUBLIC' }, { authorId: me.id }]
      },
      include: videoInclude,
      orderBy: { publishedAt: 'desc' },
      take: limit
    });

    // New users follow nobody, so the following-feed would be empty.
    // Fall back to trending public videos instead of showing a blank page.
    if (videos.length === 0) {
      const trending = await prisma.video.findMany({
        where: { status: 'PUBLISHED', visibility: 'PUBLIC', author: PUBLIC_AUTHOR },
        include: videoInclude,
        orderBy: [{ qualifiedViews: 'desc' }, { viewCount: 'desc' }, { publishedAt: 'desc' }],
        take: limit
      });
      return ok({ items: await decorateForViewer(trending, me.id), source: 'trending' });
    }

    return ok({ items: await decorateForViewer(videos, me.id), source: 'following' });
  } catch (e) {
    return handleError(e);
  }
}
