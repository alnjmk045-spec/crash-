import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Published updates, pinned first then newest. */
export async function GET() {
  try {
    const updates = await prisma.platformUpdate.findMany({
      where: { publishedAt: { lte: new Date() } },
      orderBy: [{ pinned: 'desc' }, { publishedAt: 'desc' }],
      take: 50,
      select: { slug: true, titleAr: true, bodyAr: true, category: true, pinned: true, publishedAt: true }
    });
    return ok({ updates });
  } catch (e) {
    return handleError(e);
  }
}
