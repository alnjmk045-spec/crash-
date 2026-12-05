import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok } from '@/lib/http';
import { prisma } from '@/lib/db';
import { toggleSpaceMembership } from '@/lib/community';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_req: Request, { params }: { params: { slug: string } }) {
  try {
    const user = await requireUser();
    await checkRateLimit(`community-join:${user.id}`, 60, 3600);
    const space = await prisma.communitySpace.findUnique({ where: { slug: params.slug }, select: { id: true } });
    if (!space) return ok({ joined: false }, { status: 404 });
    return ok(await toggleSpaceMembership(space.id, user.id));
  } catch (e) {
    return handleError(e);
  }
}
