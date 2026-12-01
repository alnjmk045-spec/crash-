import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { z } from 'zod';
import { permissionsFor } from '@/lib/rbac';
import { alertAdmins } from '@/lib/admin-alerts';
import { notify } from '@/lib/notify';
import { checkRateLimit } from '@/lib/rate-limit';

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
    // Opening the ticket marks the other side's messages delivered and read.
    const viewerIsOwner = ticket.userId === user.id;
    const now = new Date();
    await prisma.ticketMessage.updateMany({
      where: { ticketId: ticket.id, isStaff: viewerIsOwner, OR: [{ readAt: null }, { deliveredAt: null }] },
      data: { readAt: now, deliveredAt: now }
    });
    const typingRows = await prisma.chatTyping.findMany({
      where: { scope: `ticket:${ticket.id}`, userId: { not: user.id }, expiresAt: { gt: now } },
      select: { userId: true }
    });
    const messages = ticket.messages.map((m) => ({
      ...m,
      // Ticks only on the viewer's own messages.
      status: m.isStaff !== viewerIsOwner ? (m.readAt ? 'read' : m.deliveredAt ? 'delivered' : 'sent') : undefined
    }));
    return ok({ ticket: { ...ticket, messages }, otherTyping: typingRows.length > 0 });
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
    await checkRateLimit(`ticket-msg:${user.id}`, 20, 60);
    const message = await prisma.ticketMessage.create({
      data: { ticketId: ticket.id, userId: user.id, body, isStaff }
    });
    await prisma.chatTyping.deleteMany({ where: { scope: `ticket:${ticket.id}`, userId: user.id } });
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
