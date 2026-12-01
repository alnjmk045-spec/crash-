import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, ApiError } from '@/lib/http';
import { permissionsFor } from '@/lib/rbac';
import { checkRateLimit } from '@/lib/rate-limit';
import { setTyping } from '@/lib/dm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** "I am typing" marker for a support ticket. Owner or support staff only. */
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    await checkRateLimit(`ticket-typing:${user.id}`, 60, 60);
    const perms = await permissionsFor(user);
    const isStaff = user.isRoot || perms.includes('support.reply');
    const ticket = await prisma.supportTicket.findUnique({ where: { id: params.id }, select: { id: true, userId: true } });
    if (!ticket) throw new ApiError(404, 'التذكرة غير موجودة', 'NOT_FOUND');
    if (ticket.userId !== user.id && !isStaff) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
    await setTyping(`ticket:${ticket.id}`, user.id);
    return ok({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
