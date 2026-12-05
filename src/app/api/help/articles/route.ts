import { handleError, ok } from '@/lib/http';
import { searchArticles, categoryCounts } from '@/lib/help';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Public knowledge base search. Only published articles are ever returned. */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get('q') || '';
    const category = url.searchParams.get('category') || undefined;
    const articles = await searchArticles({ q, category, take: Number(url.searchParams.get('take') || 20) });
    const counts = await categoryCounts();
    return ok({
      articles: articles.map((a) => ({
        id: a.id,
        slug: a.slug,
        category: a.category,
        titleAr: a.titleAr,
        titleEn: a.titleEn,
        tags: a.tags,
        views: a.views,
        helpful: a.helpful,
        updatedAt: a.updatedAt.toISOString()
      })),
      counts,
      query: q
    });
  } catch (e) {
    return handleError(e);
  }
}
