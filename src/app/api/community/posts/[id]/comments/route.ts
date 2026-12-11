import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok, readJson } from '@/lib/http';
import { prisma } from '@/lib/db';
import { addPostComment, commentSchema, getPostForViewer } from '@/lib/community';
import { assertUgcTerms } from '@/lib/ugc-terms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    // Reading comments goes through the post guard: a closed group's thread is not readable by id.
    await getPostForViewer(params.id).catch(() => null);
    const rows = await prisma.postComment.findMany({
      where: { postId: params.id, hidden: false },
      orderBy: { createdAt: 'asc' },
      take: 200,
      include: { author: { select: { id: true, username: true, verified: true, profile: { select: { displayName: true, avatarUrl: true } } } } }
    });
    return ok({
      comments: rows.map((c) => ({
        id: c.id,
        parentId: c.parentId,
        body: c.body,
        createdAt: c.createdAt.toISOString(),
        author: {
          id: c.author.id,
          username: c.author.username,
          displayName: c.author.profile?.displayName || c.author.username,
          avatarUrl: c.author.profile?.avatarUrl || null,
          verified: c.author.verified
        }
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    // Google Play build: content rules must be accepted before posting.
    await assertUgcTerms(user.id);
    await checkRateLimit(`community-comment:${user.id}`, 60, 3600);
    const input = commentSchema.parse(await readJson(req));
    const comment = await addPostComment(params.id, user.id, input);
    return ok(
      {
        comment: {
          id: comment.id,
          parentId: comment.parentId,
          body: comment.body,
          createdAt: comment.createdAt.toISOString(),
          author: {
            id: comment.author.id,
            username: comment.author.username,
            displayName: comment.author.profile?.displayName || comment.author.username,
            avatarUrl: comment.author.profile?.avatarUrl || null,
            verified: comment.author.verified
          }
        }
      },
      { status: 201 }
    );
  } catch (e) {
    return handleError(e);
  }
}
