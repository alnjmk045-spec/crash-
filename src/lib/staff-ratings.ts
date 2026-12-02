import { prisma } from './db';

/** Staff who handled a ticket: everyone who replied as staff, plus the assignee. */
export function staffForTicket(messages: { userId: string; isStaff: boolean }[], assigneeId: string | null): string[] {
  const ids = new Set<string>();
  for (const m of messages) if (m.isStaff) ids.add(m.userId);
  if (assigneeId) ids.add(assigneeId);
  return [...ids];
}

/** Credits the customer's rating to every staff member who handled the ticket (idempotent per staff). */
export async function creditRating(ticketId: string, customerId: string, rating: number, note: string | null) {
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
    select: { assigneeId: true, messages: { select: { userId: true, isStaff: true } } }
  });
  if (!ticket) return [];
  const staff = staffForTicket(ticket.messages, ticket.assigneeId).filter((id) => id !== customerId);
  await prisma.$transaction(
    staff.map((staffId) =>
      prisma.staffRating.upsert({
        where: { ticketId_staffId: { ticketId, staffId } },
        create: { ticketId, staffId, customerId, rating, note },
        update: { rating, note }
      })
    )
  );
  return staff;
}
