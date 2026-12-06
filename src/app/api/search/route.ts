import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { ok, handleError, clientIp } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { videoInclude, decorateForViewer, PUBLIC_AUTHOR } from '@/lib/videos';
import { NOT_SEED_ACCOUNT } from '@/lib/seed-accounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const viewer = await getCurrentUser();
    // Public search: cap per account (or per IP when signed out).
    await checkRateLimit(`search:${viewer?.id ?? clientIp(req)}`, 60, 60);
    const q = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 60);
    if (q.length < 2) return ok({ users: [], videos: [] });

    const [users, videos] = await Promise.all([
      prisma.user.findMany({
        where: {
          status: 'ACTIVE',
          // Members who switched search visibility off, and seeded demo accounts,
          // never appear in results.
          ...NOT_SEED_ACCOUNT,
          // The owner, staff and the owner's own test sign-ups are not members
          // a stranger should find in search.
          ...PUBLIC_AUTHOR,
          profile: { is: { searchVisible: true } },
          OR: [{ username: { contains: q, mode: 'insensitive' } }, { profile: { displayName: { contains: q, mode: 'insensitive' } } }]
        },
        // Public profile fields only (name, handle, avatar, creator flag).
        select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true, isCreator: true } } },
        take: 10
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

    return ok({ users, videos: await decorateForViewer(videos, viewer?.id) });
  } catch (e) {
    return handleError(e);
  }
}
