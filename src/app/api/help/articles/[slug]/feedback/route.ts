import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok, readJson } from '@/lib/http';
import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';
import { feedbackSchema, recordArticleVote } from '@/lib/help';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: { slug: string } }) {
  try {
    const user = await requireUser();
    await checkRateLimit(`help-vote:${user.id}`, 60, 3600);
    const input = feedbackSchema.parse(await readJson(req));
    const article = await prisma.helpArticle.findUnique({ where: { slug: params.slug }, select: { id: true } });
    if (!article) throw new ApiError(404, 'المقال غير موجود / Article not found', 'ARTICLE_NOT_FOUND');
    return ok(await recordArticleVote(article.id, user.id, input.helpful));
  } catch (e) {
    return handleError(e);
  }
}
