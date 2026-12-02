import type { User } from '@prisma/client';
import { prisma } from './db';
import { isRootActor, permissionsFor } from './rbac';

export type TicketAccess = { read: boolean; reply: boolean; viaDepartment: boolean };

/**
 * Who may work on a ticket: staff with support.read / support.reply, plus active staff
 * of the department a ticket was transferred to (scoped to that department's tickets only).
 */
export async function ticketAccess(user: User, ticket: { department: string | null }): Promise<TicketAccess> {
  if (isRootActor(user)) return { read: true, reply: true, viaDepartment: false };
  const perms = await permissionsFor(user);
  let read = perms.includes('support.read');
  let reply = perms.includes('support.reply');
  let viaDepartment = false;
  if ((!read || !reply) && ticket.department && user.role === 'STAFF') {
    const sm = await prisma.staffMember.findUnique({ where: { userId: user.id }, select: { department: true, active: true } });
    if (sm?.active && sm.department === ticket.department) {
      viaDepartment = !read || !reply;
      read = true;
      reply = true;
    }
  }
  return { read, reply, viaDepartment };
}
