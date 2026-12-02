import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { z } from 'zod';
import { permissionsFor } from '@/lib/rbac';
import { alertAdmins } from '@/lib/admin-alerts';
import { notify } from '@/lib/notify';
import { creditRating } from '@/lib/staff-ratings';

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
    const assignee = ticket.assigneeId
      ? await prisma.user.findUnique({ where: { id: ticket.assigneeId }, select: { username: true } })
      : null;
    return ok({ ticket: { ...ticket, messages, assigneeUsername: assignee?.username ?? null }, otherTyping: typingRows.length > 0 });
  } catch (e) {
    return handleError(e);
  }
}

const patchSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('rate'), rating: z.number().int().min(1).max(5), note: z.string().max(300).optional() }),
  z.object({ action: z.literal('assign'), to: z.enum(['me', 'none']).default('me') }),
  z.object({ action: z.literal('status'), status: z.enum(['OPEN', 'PENDING_USER', 'RESOLVED', 'CLOSED']) }),
  z.object({ action: z.literal('priority'), priority: z.enum(['low', 'normal', 'high', 'urgent']) })
]);

/** Owner rates the support; staff take, resolve or re-prioritise a ticket. */
export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    await checkRateLimit(`support-ticket-patch:${user.id}`, 60, 3600);
    const perms = await permissionsFor(user);
    const isStaff = user.isRoot || perms.includes('support.reply');
    const ticket = await prisma.supportTicket.findUnique({ where: { id: params.id }, include: { messages: { select: { isStaff: true } } } });
    if (!ticket) throw new ApiError(404, 'التذكرة غير موجودة', 'NOT_FOUND');
    const b = patchSchema.parse(await readJson(req));

    if (b.action === 'rate') {
      if (ticket.userId !== user.id) throw new ApiError(403, 'التقييم لصاحب التذكرة فقط', 'FORBIDDEN');
      if (!ticket.messages.some((m) => m.isStaff)) throw new ApiError(409, 'التقييم بعد رد فريق الدعم', 'NOT_ANSWERED');
      const note = b.note?.trim() || null;
      await prisma.supportTicket.update({ where: { id: ticket.id }, data: { rating: b.rating, ratingNote: note, ratedAt: new Date() } });
      const staff = await creditRating(ticket.id, user.id, b.rating, note);
      return ok({ rated: true, staffCredited: staff.length });
    }
    if (!isStaff) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
    if (b.action === 'assign') {
      await prisma.supportTicket.update({ where: { id: ticket.id }, data: { assigneeId: b.to === 'me' ? user.id : null } });
    } else if (b.action === 'status') {
      await prisma.supportTicket.update({ where: { id: ticket.id }, data: { status: b.status } });
      if (b.status === 'RESOLVED' || b.status === 'CLOSED') {
        await notify({ userId: ticket.userId, type: 'SUPPORT', title: `تم حل تذكرتك: ${ticket.subject}`, body: 'قيّم خدمة فريق الدعم من صفحة الدعم، تقييمك بيوصل للموظفين اللي ردّوا عليك.', link: '/support' }).catch(() => null);
      }
    } else {
      await prisma.supportTicket.update({ where: { id: ticket.id }, data: { priority: b.priority } });
    }
    return ok({ updated: true });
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
