import { requireUser } from '@/lib/auth';
import { ApiError, handleError, ok } from '@/lib/http';
import { prisma } from '@/lib/db';
import { canModerateSpace } from '@/lib/community';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  try {
    const space = await prisma.communitySpace.findUnique({ where: { slug: params.slug }, select: { id: true } });
    if (!space) return ok({ members: [] }, { status: 404 });
    const members = await prisma.spaceMember.findMany({
      where: { spaceId: space.id },
      orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
      take: 100,
      include: { user: { select: { id: true, username: true, verified: true, profile: { select: { displayName: true, avatarUrl: true, isCreator: true } } } } }
    });
    return ok({
      members: members.map((m) => ({
        userId: m.user.id,
        username: m.user.username,
        displayName: m.user.profile?.displayName || m.user.username,
        avatarUrl: m.user.profile?.avatarUrl || null,
        verified: m.user.verified,
        isCreator: Boolean(m.user.profile?.isCreator),
        role: m.role,
        joinedAt: m.joinedAt.toISOString()
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Remove a member: owner or moderator only, and never the owner themselves. */
export async function DELETE(req: Request, { params }: { params: { slug: string } }) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const targetId = url.searchParams.get('userId');
    if (!targetId) throw new ApiError(422, 'حدد العضو / userId is required', 'VALIDATION_ERROR');

    const space = await prisma.communitySpace.findUnique({ where: { slug: params.slug }, select: { id: true, ownerId: true } });
    if (!space) throw new ApiError(404, 'المجموعة غير موجودة / Space not found', 'SPACE_NOT_FOUND');
    const viewer = await prisma.spaceMember.findUnique({ where: { spaceId_userId: { spaceId: space.id, userId: user.id } } });
    const allowed = canModerateSpace({
      viewerId: user.id,
      ownerId: space.ownerId,
      memberRole: (viewer?.role as 'MEMBER' | 'MODERATOR' | 'OWNER' | undefined) ?? null
    });
    if (!allowed) throw new ApiError(403, 'لا تملك إدارة الأعضاء / You cannot manage members', 'FORBIDDEN');
    if (targetId === space.ownerId) throw new ApiError(400, 'لا يمكن إزالة المالك / Cannot remove the owner', 'OWNER_PROTECTED');

    const member = await prisma.spaceMember.findUnique({ where: { spaceId_userId: { spaceId: space.id, userId: targetId } } });
    if (!member) return ok({ removed: false });
    await prisma.$transaction([
      prisma.spaceMember.delete({ where: { id: member.id } }),
      prisma.communitySpace.update({ where: { id: space.id }, data: { memberCount: { decrement: 1 } } })
    ]);
    return ok({ removed: true });
  } catch (e) {
    return handleError(e);
  }
}
