import { handleError, ok } from '@/lib/http';
import { getArticleBySlug } from '@/lib/help';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  try {
    const article = await getArticleBySlug(params.slug);
    if (!article) return ok({ article: null }, { status: 404 });
    return ok({
      article: {
        slug: article.slug,
        category: article.category,
        titleAr: article.titleAr,
        titleEn: article.titleEn,
        bodyAr: article.bodyAr,
        bodyEn: article.bodyEn,
        tags: article.tags,
        views: article.views,
        helpful: article.helpful,
        notHelpful: article.notHelpful,
        updatedAt: article.updatedAt.toISOString()
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
