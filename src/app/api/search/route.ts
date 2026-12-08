import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { ok, handleError, clientIp } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { videoInclude, decorateForViewer, PUBLIC_AUTHOR } from '@/lib/videos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const viewer = await getCurrentUser();
    // Public search: cap per account (or per IP when signed out).
    await checkRateLimit(`search:${viewer?.id ?? clientIp(req)}`, 60, 60);
    const q = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 60);
    if (q.length < 2) return ok({ users: [], videos: [] });

    const [foundUsers, videos] = await Promise.all([
      prisma.user.findMany({
        where: {
          status: 'ACTIVE',
          // Members who switched search visibility off never appear in results.
          // The owner, staff and the owner's own test sign-ups are not members
          // a stranger should find in search.
          ...PUBLIC_AUTHOR,
          profile: { is: { searchVisible: true } },
          OR: [{ username: { contains: q, mode: 'insensitive' } }, { profile: { displayName: { contains: q, mode: 'insensitive' } } }]
        },
        // Public profile fields only (name, handle, avatar, creator flag).
        select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true, isCreator: true } } },
        take: 30
      }),
      prisma.video.findMany({
        where: {
          status: 'PUBLISHED',
          visibility: 'PUBLIC',
          author: PUBLIC_AUTHOR,
          OR: [{ caption: { contains: q, mode: 'insensitive' } }, { hashtags: { has: q.replace(/^#/, '') } }]
        },
        include: videoInclude,
        orderBy: { viewCount: 'desc' },
        take: 12
      })
    ]);

    // Several demo profiles share one display name. Show the name, but do not
    // let the same name repeat down the page: one row per name, first wins.
    const seen = new Set<string>();
    const users = foundUsers
      .filter((u) => {
        const name = (u.profile?.displayName || u.username).trim().toLowerCase();
        if (seen.has(name)) return false;
        seen.add(name);
        return true;
      })
      .slice(0, 10);

    return ok({ users, videos: await decorateForViewer(videos, viewer?.id) });
  } catch (e) {
    return handleError(e);
  }
}
