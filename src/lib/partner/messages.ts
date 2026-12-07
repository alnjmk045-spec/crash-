import { prisma } from '../db';
import { ApiError } from '../http';

/**
 * The partner's thread with the partner desk. One thread per partner, two
 * roles in it: the partner and staff. Nothing here touches money or status.
 */

export const MESSAGE_MIN = 5;
export const MESSAGE_MAX = 1000;

/** Trims and checks a message body. */
export function cleanMessageBody(raw: string): string {
  const body = raw.trim().replace(/\s+\n/g, '\n');
  if (body.length < MESSAGE_MIN) {
    throw new ApiError(400, `الرسالة قصيرة جداً (${MESSAGE_MIN} حروف على الأقل).`, 'MESSAGE_TOO_SHORT');
  }
  if (body.length > MESSAGE_MAX) {
    throw new ApiError(400, `الرسالة طويلة جداً (${MESSAGE_MAX} حرف كحد أقصى).`, 'MESSAGE_TOO_LONG');
  }
  return body;
}

export type ThreadMessage = {
  id: string;
  from: 'PARTNER' | 'DESK';
  body: string;
  createdAt: Date;
  readAt: Date | null;
};

function shape(row: { id: string; authorRole: string; body: string; createdAt: Date; readAt: Date | null }): ThreadMessage {
  return {
    id: row.id,
    from: row.authorRole === 'STAFF' ? 'DESK' : 'PARTNER',
    body: row.body,
    createdAt: row.createdAt,
    readAt: row.readAt
  };
}

/** The thread, oldest first, capped. */
export async function threadFor(partnerId: string, take = 100): Promise<ThreadMessage[]> {
  const rows = await prisma.partnerMessage.findMany({
    where: { partnerId },
    orderBy: { createdAt: 'asc' },
    take
  });
  return rows.map(shape);
}

/** The partner writes to the desk. */
export async function sendFromPartner(input: { partnerId: string; userId: string; body: string }) {
  const body = cleanMessageBody(input.body);
  return prisma.partnerMessage.create({
    data: { partnerId: input.partnerId, authorRole: 'USER', authorId: input.userId, body }
  });
}

/** The desk answers. */
export async function sendFromDesk(input: { partnerId: string; actorId: string; body: string }) {
  const body = cleanMessageBody(input.body);
  const partner = await prisma.partner.findUnique({ where: { id: input.partnerId }, select: { id: true } });
  if (!partner) throw new ApiError(404, 'الشريك مش موجود.', 'PARTNER_NOT_FOUND');
  return prisma.partnerMessage.create({
    data: { partnerId: input.partnerId, authorRole: 'STAFF', authorId: input.actorId, body }
  });
}

/** Marks the other side's messages as read. */
export async function markRead(partnerId: string, reader: 'PARTNER' | 'DESK') {
  const otherSide = reader === 'PARTNER' ? 'STAFF' : 'USER';
  const res = await prisma.partnerMessage.updateMany({
    where: { partnerId, authorRole: otherSide, readAt: null },
    data: { readAt: new Date() }
  });
  return res.count;
}

/** Unread counts per partner, for the desk's thread list. */
export async function unreadByPartner(partnerIds: string[]) {
  if (partnerIds.length === 0) return new Map<string, number>();
  const rows = await prisma.partnerMessage.groupBy({
    by: ['partnerId'],
    where: { partnerId: { in: partnerIds }, authorRole: 'USER', readAt: null },
    _count: { _all: true }
  });
  return new Map(rows.map((r) => [r.partnerId, r._count._all]));
}
