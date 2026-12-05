/**
 * Handing a conversation to a human.
 *
 * This is the one ORACLE operation that creates something real: a support
 * ticket, with the whole conversation as its first message. It is always an
 * explicit click by a signed-in person, never something the model decides.
 * Calling it twice on the same conversation returns the same ticket instead of
 * opening a second one.
 */

import { prisma } from '@/lib/db';
import { alertAdmins } from '@/lib/admin-alerts';
import { ApiError } from '@/lib/http';
import { setConversationStatus } from './conversations';

export function buildHandoffBody(args: {
  username: string;
  audience: string;
  messages: { role: string; content: string }[];
  note?: string | null;
}): string {
  const transcript = args.messages.length
    ? args.messages
        .map((m) => {
          const who = m.role === 'USER' ? '👤 المستخدم' : m.role === 'ASSISTANT' ? '🔮 ORACLE' : '⚙️ النظام';
          return `${who}: ${m.content.trim()}`;
        })
        .join('\n\n')
    : '(لا يوجد سجل محادثة)';

  return [
    '📋 محادثة محوّلة من ORACLE',
    `المستخدم: @${args.username} · واجهة: ${args.audience}`,
    args.note ? `ملاحظة المحوّل: ${args.note}` : null,
    '',
    '— سجل المحادثة —',
    transcript,
    '',
    '— نهاية السجل —',
    'المحادثة محوّلة لمتابعة بشرية. المساعد الذكي لم ينفّذ أي إجراء على الحساب.'
  ]
    .filter((line) => line !== null)
    .join('\n');
}

export async function handOffConversation(args: {
  conversationId: string;
  actor: { id: string; username: string };
  note?: string | null;
}): Promise<{ ticketId: string; subject: string; alreadyOpen: boolean }> {
  const conversation = await prisma.oracleConversation.findUnique({
    where: { id: args.conversationId },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 100 } }
  });

  if (!conversation) throw new ApiError(404, 'المحادثة غير موجودة', 'ORACLE_CONVERSATION_NOT_FOUND');

  if (conversation.status === 'HANDED_OFF' && conversation.ticketId) {
    return { ticketId: conversation.ticketId, subject: 'محادثة محوّلة', alreadyOpen: true };
  }

  const ownerId = conversation.userId ?? args.actor.id;
  const subject = `محادثة ORACLE — ${conversation.title}`.slice(0, 140);
  const body = buildHandoffBody({
    username: args.actor.username,
    audience: conversation.audience,
    messages: conversation.messages.map((m) => ({ role: m.role, content: m.content })),
    note: args.note
  });

  const ticket = await prisma.supportTicket.create({
    data: {
      userId: ownerId,
      subject,
      category: 'oracle-handoff',
      priority: 'high',
      messages: {
        create: { userId: ownerId, body: body.slice(0, 12000) }
      }
    },
    select: { id: true, subject: true }
  });

  await setConversationStatus(conversation.id, 'HANDED_OFF', ticket.id);

  await alertAdmins({
    kind: 'TICKET',
    title: `محادثة ORACLE محوّلة لموظف من @${args.actor.username}`,
    body: `${conversation.title.slice(0, 90)} · ${conversation.messages.length} رسالة في السجل`,
    link: '/admin/tickets',
    excludeUserIds: [ownerId]
  }).catch(() => null);

  return { ticketId: ticket.id, subject: ticket.subject, alreadyOpen: false };
}
