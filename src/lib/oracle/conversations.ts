/**
 * Stored ORACLE conversations.
 *
 * A conversation is the audit trail of what the assistant was asked and what it
 * answered, including which model answered and how long it took. That record is
 * what the monitoring board reads, so it is written on every turn and never
 * edited afterwards.
 */

import type { OracleAudience, OracleTurn } from './types';
import { prisma } from '@/lib/db';

export function titleFromQuestion(question: string): string {
  const clean = question.replace(/\s+/g, ' ').trim();
  if (!clean) return 'محادثة جديدة';
  return clean.length > 60 ? `${clean.slice(0, 57).trim()}…` : clean;
}

export async function createConversation(args: {
  userId: string | null;
  audience: OracleAudience;
  title: string;
}): Promise<{ id: string }> {
  return prisma.oracleConversation.create({
    data: {
      userId: args.userId,
      audience: args.audience,
      title: args.title.slice(0, 120),
      lastMessageAt: new Date()
    },
    select: { id: true }
  });
}

export async function appendMessage(args: {
  conversationId: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  model?: string | null;
  latencyMs?: number | null;
  grounded?: unknown;
}): Promise<{ id: string }> {
  const message = await prisma.oracleMessage.create({
    data: {
      conversationId: args.conversationId,
      role: args.role,
      content: args.content,
      model: args.model ?? null,
      latencyMs: args.latencyMs ?? null,
      grounded: (args.grounded ?? undefined) as never
    },
    select: { id: true }
  });

  await prisma.oracleConversation.update({
    where: { id: args.conversationId },
    data: {
      messageCount: { increment: 1 },
      lastMessageAt: new Date(),
      ...(args.role === 'ASSISTANT' && args.model ? { lastModel: args.model } : {}),
      ...(args.role === 'ASSISTANT' && !args.model ? { fallbackCount: { increment: 1 } } : {})
    }
  });

  return message;
}

export type ConversationRow = {
  id: string;
  userId: string | null;
  audience: OracleAudience;
  title: string;
  status: string;
  ticketId: string | null;
  messageCount: number;
  fallbackCount: number;
  lastModel: string | null;
  lastMessageAt: Date;
  createdAt: Date;
};

export async function listConversations(args: {
  userId?: string | null;
  status?: string;
  audience?: string;
  /** Free text over the title and the stored messages. Never over nothing. */
  q?: string;
  take?: number;
}): Promise<ConversationRow[]> {
  const take = Math.min(Math.max(args.take ?? 30, 1), 100);
  const q = args.q?.trim();
  return prisma.oracleConversation.findMany({
    where: {
      ...(args.userId ? { userId: args.userId } : {}),
      ...(args.status ? { status: args.status } : {}),
      ...(args.audience ? { audience: args.audience as never } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' as const } },
              { messages: { some: { content: { contains: q, mode: 'insensitive' as const } } } }
            ]
          }
        : {})
    },
    orderBy: { lastMessageAt: 'desc' },
    take
  }) as Promise<ConversationRow[]>;
}

export async function getConversation(id: string) {
  return prisma.oracleConversation.findUnique({
    where: { id },
    include: { messages: { orderBy: { createdAt: 'asc' } }, feedback: { orderBy: { createdAt: 'desc' }, take: 5 } }
  });
}

export function toTurns(
  messages: { id: string; role: string; content: string; model: string | null; createdAt: Date }[]
): OracleTurn[] {
  return messages.map((m) => ({
    id: m.id,
    role: m.role as OracleTurn['role'],
    content: m.content,
    createdAt: m.createdAt.toISOString(),
    model: m.model,
    fallback: m.role === 'ASSISTANT' && !m.model
  }));
}

export async function setConversationStatus(
  id: string,
  status: 'OPEN' | 'HANDED_OFF' | 'CLOSED',
  ticketId?: string
) {
  return prisma.oracleConversation.update({
    where: { id },
    data: {
      status,
      ...(ticketId ? { ticketId, handedOffAt: new Date() } : {})
    },
    select: { id: true, status: true, ticketId: true }
  });
}

export async function addFeedback(args: {
  conversationId: string;
  rating: number;
  note?: string | null;
  userId?: string | null;
  messageId?: string | null;
}) {
  const rating = Math.min(5, Math.max(1, Math.round(args.rating)));
  return prisma.oracleFeedback.create({
    data: {
      conversationId: args.conversationId,
      rating,
      note: args.note ?? null,
      userId: args.userId ?? null,
      messageId: args.messageId ?? null
    },
    select: { id: true, rating: true }
  });
}
