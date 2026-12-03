import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { z } from 'zod';
import { isChatMediaUrl } from '@/lib/chat-media';
import { DEPARTMENTS, isTransferDepartment } from '@/lib/rbac';
import { ticketAccess } from '@/lib/ticket-access';
import { audit } from '@/lib/audit';
import { clientIp } from '@/lib/http';
import { alertAdmins } from '@/lib/admin-alerts';
import { notify } from '@/lib/notify';
import { creditRating } from '@/lib/staff-ratings';
import { inShiftStaffIds } from '@/lib/shift';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

/** Adds a one-time "staff joined" system line the first time a given staff member enters the conversation. */
async function ensureStaffJoinLine(ticketId: string, staff: { id: string; username: string }) {
  const existing = await prisma.ticketMessage.findFirst({ where: { ticketId, userId: staff.id, kind: 'system' }, select: { id: true } });
  if (existing) return;
  const profile = await prisma.profile.findUnique({ where: { userId: staff.id }, select: { displayName: true } });
  const name = profile?.displayName?.trim() || `@${staff.username}`;
  await prisma.ticketMessage.create({
    data: { ticketId, userId: staff.id, body: `انضم ${name} من فريق الدعم للمحادثة 👋`, isStaff: true, kind: 'system' }
  });
}

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: params.id },
      include: { messages: { orderBy: { createdAt: 'asc' } }, user: { select: { username: true } }, transfers: { orderBy: { createdAt: 'asc' } } }
    });
    if (!ticket) throw new ApiError(404, 'التذكرة غير موجودة', 'NOT_FOUND');
    const isStaff = (await ticketAccess(user, ticket)).read;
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
    const authorIds = [...new Set(ticket.messages.map((m) => m.userId))];
    const authors = authorIds.length
      ? await prisma.user.findMany({ where: { id: { in: authorIds } }, select: { id: true, username: true, profile: { select: { displayName: true } } } })
      : [];
    const authorById = new Map(authors.map((a) => [a.id, a.profile?.displayName?.trim() || `@${a.username}`]));
    const messages = ticket.messages.map((m) => ({
      ...m,
      authorName: authorById.get(m.userId) ?? null,
      // Ticks only on the viewer's own messages.
      status: m.isStaff !== viewerIsOwner ? (m.readAt ? 'read' : m.deliveredAt ? 'delivered' : 'sent') : undefined
    }));
    const assignee = ticket.assigneeId
      ? await prisma.user.findUnique({ where: { id: ticket.assigneeId }, select: { username: true } })
      : null;
    // Transfer history (internal notes) is for staff only; the customer just sees the current department.
    let transfers: unknown[] = [];
    if (isStaff && ticket.userId !== user.id) {
      const byIds = [...new Set(ticket.transfers.map((t) => t.byId))];
      const byUsers = byIds.length ? await prisma.user.findMany({ where: { id: { in: byIds } }, select: { id: true, username: true } }) : [];
      const bn = new Map(byUsers.map((u) => [u.id, u.username]));
      transfers = ticket.transfers.map((t) => ({ ...t, by: bn.get(t.byId) ?? '—', toLabel: DEPARTMENTS[t.toDepartment]?.labelAr ?? t.toDepartment, fromLabel: t.fromDepartment ? DEPARTMENTS[t.fromDepartment]?.labelAr ?? t.fromDepartment : null }));
    }
    const { transfers: _omit, ...rest } = ticket;
    void _omit;
    return ok({
      ticket: { ...rest, messages, assigneeUsername: assignee?.username ?? null, departmentLabel: ticket.department ? DEPARTMENTS[ticket.department]?.labelAr ?? ticket.department : null, transfers },
      otherTyping: typingRows.length > 0
    });
  } catch (e) {
    return handleError(e);
  }
}

const patchSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('rate'), rating: z.number().int().min(1).max(5), note: z.string().max(300).optional() }),
  z.object({ action: z.literal('assign'), to: z.enum(['me', 'none']).default('me') }),
  z.object({ action: z.literal('status'), status: z.enum(['OPEN', 'PENDING_USER', 'RESOLVED', 'CLOSED']) }),
  z.object({ action: z.literal('priority'), priority: z.enum(['low', 'normal', 'high', 'urgent']) }),
  z.object({ action: z.literal('transfer'), department: z.string().min(2).max(40), note: z.string().trim().min(3).max(300) }),
  z.object({ action: z.literal('allow_images'), allow: z.boolean() }),
  z.object({ action: z.literal('close') })
]);

/** Owner rates the support; staff take, resolve or re-prioritise a ticket. */
export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    await checkRateLimit(`support-ticket-patch:${user.id}`, 60, 3600);
    const ticket = await prisma.supportTicket.findUnique({ where: { id: params.id }, include: { messages: { select: { isStaff: true } } } });
    if (!ticket) throw new ApiError(404, 'التذكرة غير موجودة', 'NOT_FOUND');
    const isStaff = (await ticketAccess(user, ticket)).reply;
    const b = patchSchema.parse(await readJson(req));

    if (b.action === 'rate') {
      if (ticket.userId !== user.id) throw new ApiError(403, 'التقييم لصاحب التذكرة فقط', 'FORBIDDEN');
      if (!ticket.messages.some((m) => m.isStaff)) throw new ApiError(409, 'التقييم بعد رد فريق الدعم', 'NOT_ANSWERED');
      const note = b.note?.trim() || null;
      await prisma.supportTicket.update({ where: { id: ticket.id }, data: { rating: b.rating, ratingNote: note, ratedAt: new Date() } });
      const staff = await creditRating(ticket.id, user.id, b.rating, note);
      return ok({ rated: true, staffCredited: staff.length });
    }
    if (b.action === 'allow_images') {
      if (!isStaff || ticket.userId === user.id) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
      if (ticket.status === 'CLOSED') throw new ApiError(409, 'التذكرة مغلقة', 'TICKET_CLOSED');
      if (ticket.imageAllowed === b.allow) return ok({ imageAllowed: b.allow, already: true });
      await prisma.supportTicket.update({ where: { id: ticket.id }, data: { imageAllowed: b.allow } });
      await prisma.ticketMessage.create({
        data: { ticketId: ticket.id, userId: user.id, body: b.allow ? 'سمح فريق الدعم بإرسال صورة. اضغط على زر الصورة لإضافتها.' : 'أوقف فريق الدعم إرسال الصور', isStaff: true, kind: 'system' }
      });
      if (b.allow) {
        await notify({ userId: ticket.userId, type: 'SUPPORT', title: 'تقدر تبعت صورة دلوقتي', body: ticket.subject.slice(0, 120), link: `/support/${ticket.id}` }).catch(() => null);
      }
      return ok({ imageAllowed: b.allow });
    }
    if (b.action === 'close') {
      const isOwner = ticket.userId === user.id;
      if (!isOwner && !isStaff) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
      if (ticket.status === 'CLOSED') return ok({ closed: true, already: true });
      let line: string;
      if (isOwner) {
        line = 'أنهى العميل المحادثة';
      } else {
        const profile = await prisma.profile.findUnique({ where: { userId: user.id }, select: { displayName: true } });
        const name = profile?.displayName?.trim() || `@${user.username}`;
        line = `أغلق ${name} من فريق الدعم المحادثة ✅`;
      }
      await prisma.$transaction([
        prisma.supportTicket.update({ where: { id: ticket.id }, data: { status: 'CLOSED' } }),
        prisma.ticketMessage.create({ data: { ticketId: ticket.id, userId: user.id, body: line, isStaff: !isOwner, kind: 'system' } })
      ]);
      if (!isOwner) {
        // Staff closed: prompt the customer to rate the service.
        await notify({ userId: ticket.userId, type: 'SUPPORT', title: `اتقفلت محادثتك: ${ticket.subject}`, body: 'قيّم خدمة فريق الدعم من صفحة الدعم، تقييمك بيوصل للموظفين اللي ردّوا عليك.', link: '/support' }).catch(() => null);
      }
      return ok({ closed: true });
    }
    if (!isStaff) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
    if (b.action === 'transfer') {
      if (!isTransferDepartment(b.department)) throw new ApiError(422, 'قسم غير صالح', 'BAD_DEPARTMENT');
      if (ticket.department === b.department) throw new ApiError(409, 'التذكرة في نفس القسم بالفعل', 'SAME_DEPARTMENT');
      if (ticket.status === 'CLOSED') throw new ApiError(409, 'التذكرة مغلقة', 'TICKET_CLOSED');
      await prisma.$transaction([
        prisma.ticketTransfer.create({ data: { ticketId: ticket.id, fromDepartment: ticket.department, toDepartment: b.department, note: b.note, byId: user.id } }),
        prisma.supportTicket.update({ where: { id: ticket.id }, data: { department: b.department, assigneeId: null, status: 'OPEN' } })
      ]);
      await audit({ actorId: user.id, action: 'TICKET_TRANSFER', targetType: 'ticket', targetId: ticket.id, metadata: { from: ticket.department, to: b.department, note: b.note }, ip: clientIp(req) });
      const label = DEPARTMENTS[b.department]?.labelAr ?? b.department;
      const members = await prisma.staffMember.findMany({ where: { department: b.department, active: true, userId: { not: user.id } }, select: { userId: true }, take: 100 });
      // Owner decision, 2026-12-03: every staff account whose shift is
      // active hears about the transfer, online or not.
      let targets = members;
      try {
        const inShift = await inShiftStaffIds(members.map((m) => m.userId));
        targets = members.filter((m) => inShift.has(m.userId));
      } catch {
        /* shift check failed: keep the member list as-is */
      }
      await Promise.all(
        targets.map((m) => notify({ userId: m.userId, type: 'SUPPORT', title: `تذكرة محوّلة لقسمك: ${ticket.subject}`, body: `${user.username}: ${b.note}`.slice(0, 200), link: '/admin/tickets' }).catch(() => null))
      );
      await notify({ userId: ticket.userId, type: 'SUPPORT', title: `تم تحويل تذكرتك للقسم المختص (${label})`, body: ticket.subject.slice(0, 120), link: `/support/${ticket.id}` }).catch(() => null);
      return ok({ transferred: true, department: b.department, notified: targets.length });
    }
    if (b.action === 'assign') {
      await prisma.supportTicket.update({ where: { id: ticket.id }, data: { assigneeId: b.to === 'me' ? user.id : null } });
      if (b.to === 'me') await ensureStaffJoinLine(ticket.id, user);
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

const messageSchema = z
  .object({ body: z.string().max(2000).default(''), mediaUrl: z.string().max(600).optional() })
  .refine((v) => v.body.trim().length > 0 || !!v.mediaUrl, 'اكتب رسالة أو أرفق صورة');

export async function POST(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    await checkRateLimit(`support-tickets-id:${user.id}`, 30, 3600);
    const ticket = await prisma.supportTicket.findUnique({ where: { id: params.id } });
    if (!ticket) throw new ApiError(404, 'التذكرة غير موجودة', 'NOT_FOUND');
    const isStaff = (await ticketAccess(user, ticket)).reply;
    if (ticket.userId !== user.id && !isStaff) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
    if (ticket.status === 'CLOSED') throw new ApiError(409, 'التذكرة مغلقة', 'TICKET_CLOSED');

    const { body: rawBody, mediaUrl } = messageSchema.parse(await readJson(req));
    if (mediaUrl) {
      // Customers may attach an image only while staff has allowed it; staff attachments are not part of this flow.
      if (ticket.userId !== user.id) throw new ApiError(403, 'الصور من العميل فقط', 'FORBIDDEN');
      if (!ticket.imageAllowed) throw new ApiError(403, 'لازم موظف الدعم يسمح بإرسال صورة الأول', 'IMAGE_NOT_ALLOWED');
      if (!isChatMediaUrl(mediaUrl, 'image', user.id)) throw new ApiError(422, 'ملف غير صالح', 'BAD_MEDIA');
    }
    const body = rawBody.trim() || '📷 صورة';
    await checkRateLimit(`ticket-msg:${user.id}`, 20, 60);
    if (isStaff) await ensureStaffJoinLine(ticket.id, user);
    const message = await prisma.ticketMessage.create({
      data: { ticketId: ticket.id, userId: user.id, body, isStaff, mediaUrl: mediaUrl ?? null }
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
