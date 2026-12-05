import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok, readJson } from '@/lib/http';
import { prisma } from '@/lib/db';
import { articleSchema, articleSlug } from '@/lib/help';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Knowledge base authoring: staff with help.manage only. */
export async function GET(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'help.manage');
    const url = new URL(req.url);
    const status = url.searchParams.get('status') || undefined;
    const articles = await prisma.helpArticle.findMany({
      where: status ? { status } : {},
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: { author: { select: { username: true } } }
    });
    return ok({
      articles: articles.map((a) => ({
        id: a.id,
        slug: a.slug,
        category: a.category,
        titleAr: a.titleAr,
        titleEn: a.titleEn,
        status: a.status,
        views: a.views,
        helpful: a.helpful,
        notHelpful: a.notHelpful,
        author: a.author.username,
        updatedAt: a.updatedAt.toISOString()
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'help.manage');
    await checkRateLimit(`help-create:${user.id}`, 40, 3600);
    const input = articleSchema.parse(await readJson(req));
    const status = input.status || 'DRAFT';
    const suffix = Math.random().toString(36).slice(2, 8);
    const article = await prisma.helpArticle.create({
      data: {
        slug: articleSlug(input.titleEn, input.titleAr, suffix),
        category: input.category,
        titleAr: input.titleAr,
        titleEn: input.titleEn,
        bodyAr: input.bodyAr,
        bodyEn: input.bodyEn,
        tags: input.tags || [],
        status,
        publishedAt: status === 'PUBLISHED' ? new Date() : null,
        authorId: user.id
      }
    });
    return ok({ article: { id: article.id, slug: article.slug, status: article.status } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
