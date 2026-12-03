import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError } from '@/lib/http';
import { shiftGate } from '@/lib/shift';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Read-only, cheap: last heartbeat and last login per staff member. Polled by the supervisor board. */
export async function GET() {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'supervisor.read');
    const staff = await prisma.staffMember.findMany({
      select: { userId: true, user: { select: { lastActiveAt: true, lastLoginAt: true, shift: true, telegramId: true } } },
      take: 200
    });
    return ok({
      serverTime: new Date().toISOString(),
      presence: staff.map((s) => ({
        userId: s.userId,
        lastActiveAt: s.user.lastActiveAt,
        lastLoginAt: s.user.lastLoginAt,
        // 'ok' | 'outside' (off shift) | 'no_shift' (no active schedule, shown to the supervisor whatever the enforcement flag says)
        shift: shiftGate(s.user.shift, true),
        telegramLinked: Boolean(s.user.telegramId)
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
