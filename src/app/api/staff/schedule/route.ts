import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, fail, handleError } from '@/lib/http';
import { isInShift, isOnlineAt, shiftSummaryAr } from '@/lib/shift';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The signed-in staff member's own schedule and live availability.
 * Uses requireUser (not requireStaff) on purpose: an out-of-shift account
 * must still be able to read its own schedule.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const staff = await prisma.staffMember.findUnique({ where: { userId: user.id } });
    const isRoot = Boolean(user.isRoot || user.role === 'ROOT_ADMIN');
    // Same rule as the rest of the workspace: a deactivated staff row loses it.
    if (!isRoot && !staff) {
      return fail(403, 'غير مصرح', 'FORBIDDEN');
    }
    if (!isRoot && staff && !staff.active) {
      return fail(403, 'حسابك موقوف حاليًا. كلّم الإدارة.', 'STAFF_INACTIVE');
    }
    const shift = await prisma.staffShift.findUnique({ where: { userId: user.id } });
    return ok({
      shift,
      withinShift: isInShift(shift),
      online: isOnlineAt(user.lastActiveAt),
      summary: shiftSummaryAr(shift)
    });
  } catch (e) {
    return handleError(e);
  }
}
