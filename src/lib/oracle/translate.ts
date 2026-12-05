/**
 * Translating a conversation.
 *
 * Only a live model can translate; there is no honest fallback for "turn
 * Arabic into English" without one. When no provider is configured the call
 * says exactly that instead of returning a fake translation.
 */

import { completeChat } from '@/lib/ai';
import { loadAiConfig } from '@/lib/aiConfig';
import { prisma } from '@/lib/db';
import type { OracleTurn } from './types';

export const TRANSLATION_TARGETS = [
  { code: 'en', ar: 'إنجليزي', en: 'English' },
  { code: 'ar', ar: 'عربي', en: 'Arabic' }
] as const;

export type TranslationTarget = (typeof TRANSLATION_TARGETS)[number]['code'];

export type TranslationResult = {
  translated: string | null;
  target: TranslationTarget;
  live: boolean;
  model: string;
  reason?: string;
};

export async function translateConversation(args: {
  conversationId: string;
  target: TranslationTarget;
  createdBy?: string | null;
}): Promise<TranslationResult> {
  const cfg = await loadAiConfig();
  if (!cfg.key) {
    return {
      translated: null,
      target: args.target,
      live: false,
      model: '',
      reason: 'مفيش مزوّد ذكاء اصطناعي مُعد، والترجمة مش ممكنة بدون نموذج. اضبط المزوّد من /admin/ai.'
    };
  }

  const conversation = await prisma.oracleConversation.findUnique({
    where: { id: args.conversationId },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 200 } }
  });
  if (!conversation) throw new Error('conversation not found');

  const turns: OracleTurn[] = conversation.messages.map((m) => ({
    role: m.role as OracleTurn['role'],
    content: m.content
  }));

  const transcript = turns
    .map((t) => `${t.role === 'USER' ? 'مستخدم' : 'مساعد'}: ${t.content.slice(0, 800)}`)
    .join('\n');

  const targetLabel = TRANSLATION_TARGETS.find((t) => t.code === args.target)?.ar ?? args.target;

  const completion = await completeChat({
    system: [
      `ترجم المحادثة التالية إلى ${targetLabel}.`,
      'حافظ على ترتيب الرسائل وعلى من قال كل رسالة.',
      'ممنوع تزوّد أو تشرح أو تلخّص. الترجمة بس.',
      'لو فيه مصطلح مالي أو تقني، سيب المصطلح الأصلي بين قوسين.'
    ].join('\n'),
    question: transcript.slice(0, 8000),
    temperature: 0.1,
    maxTokens: 1500
  });

  if (!completion) {
    return {
      translated: null,
      target: args.target,
      live: false,
      model: '',
      reason: 'المزوّد ما ردّش على طلب الترجمة. جرّب تاني أو راجع إعدادات المزوّد.'
    };
  }

  await prisma.oracleAnalysis.create({
    data: {
      kind: 'TRANSLATION',
      subjectType: 'OracleConversation',
      subjectId: args.conversationId,
      title: `ترجمة (${targetLabel}): ${conversation.title}`.slice(0, 160),
      payload: { target: args.target, translated: completion.text },
      model: completion.model,
      createdBy: args.createdBy ?? null
    }
  }).catch(() => null);

  return { translated: completion.text, target: args.target, live: true, model: completion.model };
}
