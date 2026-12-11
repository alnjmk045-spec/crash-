import { getCurrentUser, requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok, readJson } from '@/lib/http';
import { listPosts, createPost, postSchema, serializePost, likedPostIds, pageSize, FEED_TABS, type FeedTab } from '@/lib/community';
import { assertUgcTerms } from '@/lib/ugc-terms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Public read: anyone can browse published community posts. */
export async function GET(req: Request) {
  try {
    const me = await getCurrentUser().catch(() => null);
    const url = new URL(req.url);
    const tabRaw = url.searchParams.get('tab') || 'latest';
    const tab: FeedTab = (FEED_TABS as readonly string[]).includes(tabRaw) ? (tabRaw as FeedTab) : 'latest';
    const { posts, nextCursor } = await listPosts({
      viewerId: me?.id ?? null,
      spaceId: url.searchParams.get('space'),
      authorId: url.searchParams.get('author'),
      tab,
      cursor: url.searchParams.get('cursor'),
      take: pageSize(url.searchParams.get('take'))
    });
    const liked = await likedPostIds(me?.id, posts.map((p) => p.id));
    return ok({ posts: posts.map((p) => serializePost(p, liked.has(p.id))), nextCursor, tab });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    // Google Play build: content rules must be accepted before posting.
    await assertUgcTerms(user.id);
    await checkRateLimit(`community-post:${user.id}`, 20, 3600);
    const input = postSchema.parse(await readJson(req));
    const post = await createPost(user.id, input);
    return ok({ post: serializePost(post) }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
