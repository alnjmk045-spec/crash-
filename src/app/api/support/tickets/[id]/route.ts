import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { z } from 'zod';
import { permissionsFor } from '@/lib/rbac';
import { alertAdmins } from '@/lib/admin-alerts';
import { notify } from '@/lib/notify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const perms = await permissionsFor(user);
    const isStaff = user.isRoot || perms.includes('support.read');
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: params.id },
      include: { messages: { orderBy: { createdAt: 'asc' } }, user: { select: { username: true } } }
    });
    if (!ticket) throw new ApiError(404, 'التذكرة غير موجودة', 'NOT_FOUND');
    if (ticket.userId !== user.id && !isStaff) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
    return ok({ ticket });
  } catch (e) {
    return handleError(e);
  }
}

const messageSchema = z.object({ body: z.string().min(1).max(2000) });

export async function POST(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    await checkRateLimit(`support-tickets-id:${user.id}`, 30, 3600);
    const perms = await permissionsFor(user);
    const isStaff = user.isRoot || perms.includes('support.reply');
    const ticket = await prisma.supportTicket.findUnique({ where: { id: params.id } });
    if (!ticket) throw new ApiError(404, 'التذكرة غير موجودة', 'NOT_FOUND');
    if (ticket.userId !== user.id && !isStaff) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
    if (ticket.status === 'CLOSED') throw new ApiError(409, 'التذكرة مغلقة', 'TICKET_CLOSED');

    const { body } = messageSchema.parse(await readJson(req));
    const message = await prisma.ticketMessage.create({
      data: { ticketId: ticket.id, userId: user.id, body, isStaff }
    });
    await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: { status: isStaff ? 'PENDING_USER' : 'OPEN' }
    });

    if (isStaff) {
      // Staff answered — the ticket owner must hear about it in-app.
      await notify({
        userId: ticket.userId,
        type: 'SUPPORT',
        title: `رد جديد على تذكرتك: ${ticket.subject}`,
        body: body.slice(0, 200),
        link: `/support/${ticket.id}`
      }).catch(() => null);
    } else {
      // The user replied — pull the ticket back to the top of the admin queue.
      await alertAdmins({
        kind: 'TICKET_REPLY',
        title: `رد جديد من @${user.username} على تذكرة: ${ticket.subject}`,
        body: body.slice(0, 200),
        link: '/admin/tickets',
        excludeUserIds: [user.id]
      });
    }

    return ok({ message }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
