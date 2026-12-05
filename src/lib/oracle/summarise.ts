/**
 * Conversation summaries.
 *
 * The deterministic summary is always available: it quotes what was said and
 * marks what was not resolved. A live model may rewrite it more fluently, but
 * it is told to keep every fact and to add nothing. A summary never claims the
 * assistant took an action.
 */

import { completeChat } from '@/lib/ai';
import { loadAiConfig } from '@/lib/aiConfig';
import { prisma } from '@/lib/db';
import type { OracleTurn } from './types';

export type OracleSummary = {
  summary: string;
  asks: string[];
  unresolved: string[];
  handoffRecommended: boolean;
  live: boolean;
  model: string;
  turns: number;
};

const ASK_HINTS = /(عايز|عاوز|محتاج|مش قادر|مش عارف|ممكن|ازاي|إزاي|ليه|ليه|فين|امتى|إمتى|هل|help|how|why|where|can i)/i;

function short(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/** Extractive, honest, and testable: no invention, no inference. */
export function summariseTurns(turns: OracleTurn[]): Omit<OracleSummary, 'live' | 'model'> {
  const user = turns.filter((t) => t.role === 'USER');
  const assistant = turns.filter((t) => t.role === 'ASSISTANT');

  const asks = user
    .filter((t) => ASK_HINTS.test(t.content) || t.content.includes('?'))
    .map((t) => short(t.content))
    .slice(0, 5);

  const first = user[0] ? short(user[0].content, 200) : '';
  const lastAssistant = assistant[assistant.length - 1];
  const mentionedHandoff = assistant.some((t) => /تحويل|مختص|تذكرة|handoff/i.test(t.content));

  // A question is unresolved when it came after the last assistant answer, or
  // when the assistant explicitly said it did not know.
  const lastAssistantIndex = turns.map((t) => t.role).lastIndexOf('ASSISTANT');
  const unresolved = turns
    .slice(lastAssistantIndex + 1)
    .filter((t) => t.role === 'USER')
    .map((t) => short(t.content))
    .slice(0, 4);

  const admittedGap = assistant.some((t) => /مش لاقي|مش متأكد|مش موجودة في قاعدة|مش عارف/.test(t.content));

  const summary = [
    `محادثة من ${turns.length} رسالة (${user.length} من المستخدم و${assistant.length} من المساعد).`,
    first ? `أول سؤال: ${first}` : 'المستخدم لم يكتب سؤالًا بعد.',
    asks.length > 1 ? `طلبات متكررة: ${asks.slice(1).join(' | ')}` : '',
    lastAssistant ? `آخر رد للمساعد: ${short(lastAssistant.content, 200)}` : 'المساعد لم يرد بعد.',
    unresolved.length ? `رسائل بعد آخر رد لسه بدون إجابة: ${unresolved.join(' | ')}` : 'كل رسائل المستخدم اتجاوبت.'
  ]
    .filter(Boolean)
    .join('\n');

  return {
    summary,
    asks,
    unresolved,
    handoffRecommended: Boolean(unresolved.length || admittedGap || mentionedHandoff),
    turns: turns.length
  };
}

const SUMMARY_PROMPT = [
  'انت تلخّص محادثة بين مستخدم ومنصة FORTRESS.',
  'اكتب ملخص من 3 إلى 6 أسطر: المشكلة، اللي اتحاول، اللي لسه معلّق، والقرار المقترح.',
  'ممنوع تخترع أي معلومة مش في المحادثة. ممنوع تقول إن المساعد نفّذ إجراء.',
  'اكتب عربي مصري بسيط بدون عناوين Markdown.'
].join('\n');

export async function summariseConversation(args: {
  conversationId: string;
  createdBy?: string | null;
  persist?: boolean;
}): Promise<OracleSummary> {
  const conversation = await prisma.oracleConversation.findUnique({
    where: { id: args.conversationId },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 200 } }
  });
  if (!conversation) throw new Error('conversation not found');

  const turns: OracleTurn[] = conversation.messages.map((m) => ({
    role: m.role as OracleTurn['role'],
    content: m.content,
    createdAt: m.createdAt.toISOString(),
    model: m.model
  }));

  const base = summariseTurns(turns);
  const cfg = await loadAiConfig();

  let summary = base.summary;
  let live = false;
  let model = '';

  if (cfg.key && turns.length > 0) {
    const transcript = turns.map((t) => `${t.role === 'USER' ? 'مستخدم' : 'مساعد'}: ${t.content.slice(0, 800)}`).join('\n');
    const completion = await completeChat({
      system: SUMMARY_PROMPT,
      question: `المحادثة:\n${transcript.slice(0, 8000)}`,
      temperature: 0.2,
      maxTokens: 500
    });
    if (completion) {
      summary = `${completion.text}\n\n— تفاصيل آليّة —\n${base.summary}`;
      live = true;
      model = completion.model;
    }
  }

  const result: OracleSummary = { ...base, summary, live, model };

  if (args.persist !== false) {
    await prisma.oracleAnalysis.create({
      data: {
        kind: 'CONVERSATION_SUMMARY',
        subjectType: 'OracleConversation',
        subjectId: args.conversationId,
        title: `ملخص: ${conversation.title}`.slice(0, 160),
        payload: {
          summary: result.summary,
          asks: result.asks,
          unresolved: result.unresolved,
          handoffRecommended: result.handoffRecommended,
          turns: result.turns,
          live: result.live
        },
        model: live ? model : null,
        createdBy: args.createdBy ?? null
      }
    }).catch(() => null);
  }

  return result;
}
