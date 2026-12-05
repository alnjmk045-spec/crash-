import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { prisma } from '@/lib/db';
import { articlePatchSchema } from '@/lib/help';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'help.manage');
    const patch = articlePatchSchema.parse(await readJson(req));
    const existing = await prisma.helpArticle.findUnique({ where: { id: params.id }, select: { id: true, status: true } });
    if (!existing) throw new ApiError(404, 'المقال غير موجود / Article not found', 'ARTICLE_NOT_FOUND');

    const article = await prisma.helpArticle.update({
      where: { id: params.id },
      data: {
        category: patch.category,
        titleAr: patch.titleAr,
        titleEn: patch.titleEn,
        bodyAr: patch.bodyAr,
        bodyEn: patch.bodyEn,
        tags: patch.tags,
        status: patch.status,
        publishedAt:
          patch.status === 'PUBLISHED' && existing.status !== 'PUBLISHED' ? new Date() : undefined
      }
    });
    return ok({ article: { id: article.id, slug: article.slug, status: article.status } });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'help.manage');
    await prisma.helpArticle.delete({ where: { id: params.id } });
    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}
