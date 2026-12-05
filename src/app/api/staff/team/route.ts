import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';
import { staffApiContext } from '@/lib/staff/api';
import { canViewDepartmentBoard } from '@/lib/staff/registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET — the staff members this person may act on: everyone in the departments
 * they can open, never the whole company by default. Used to fill the assignee
 * and profile pickers, so a picker can only offer people the API would accept.
 */
export async function GET() {
  try {
    const ctx = await staffApiContext();
    const members = await prisma.staffMember.findMany({
      where: { active: true },
      orderBy: [{ department: 'asc' }, { title: 'asc' }],
      select: {
        userId: true,
        department: true,
        title: true,
        user: { select: { username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
      }
    });

    const visible = members.filter(
      (m) => m.userId === ctx.userId || canViewDepartmentBoard(ctx.actor, m.department) || ctx.overseer
    );

    return ok({
      items: visible.map((m) => ({
        userId: m.userId,
        name: m.user.profile?.displayName || m.user.username,
        department: m.department,
        title: m.title,
        self: m.userId === ctx.userId
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
