import { getCurrentUser, requireUser } from '@/lib/auth';
import { handleError, ok, readJson } from '@/lib/http';
import { prisma } from '@/lib/db';
import { getSpaceBySlug, updateSpace, spacePatchSchema } from '@/lib/community';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  try {
    const me = await getCurrentUser().catch(() => null);
    const space = await getSpaceBySlug(params.slug, me?.id ?? null);
    if (!space) return ok({ space: null }, { status: 404 });
    return ok({
      space: {
        id: space.id,
        slug: space.slug,
        kind: space.kind,
        name: space.name,
        description: space.description,
        icon: space.icon,
        visibility: space.visibility,
        memberCount: space.memberCount,
        postCount: space.postCount,
        ownerId: space.ownerId,
        viewerRole: space.viewerRole
      }
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request, { params }: { params: { slug: string } }) {
  try {
    const user = await requireUser();
    const space = await prisma.communitySpace.findUnique({ where: { slug: params.slug }, select: { id: true } });
    if (!space) return ok({ updated: false }, { status: 404 });
    const patch = spacePatchSchema.parse(await readJson(req));
    const updated = await updateSpace(space.id, user.id, patch);
    return ok({ space: { id: updated.id, slug: updated.slug, description: updated.description, visibility: updated.visibility, icon: updated.icon } });
  } catch (e) {
    return handleError(e);
  }
}
