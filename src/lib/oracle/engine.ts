/**
 * ORACLE's answer engine.
 *
 * One question in, one grounded answer out. The order matters:
 *
 *   knowledge → context → prompt → model (or deterministic fallback) → record
 *
 * The engine never performs an action. It returns text, the sources it used,
 * and a list of steps a human should take. Anything that would change data is a
 * proposal (`lib/oracle/proposals.ts`) or a handoff (`lib/oracle/handoff.ts`),
 * both of which are separate, explicit, audited calls.
 */

import { completeChat } from '@/lib/ai';
import { loadAiConfig } from '@/lib/aiConfig';
import { prisma } from '@/lib/db';
import { buildOracleContext, type OracleViewerInput } from './context';
import { appendMessage, createConversation, titleFromQuestion } from './conversations';
import { coreEntries, entryFromHelpArticle, searchKnowledge, type KnowledgeEntry } from './knowledge';
import { buildSystemPrompt, detectActionRequest } from './prompt';
import { fallbackAnswer } from './fallback';
import type { OracleAnswer, OracleAudience, OracleKnowledgeHit, OracleSuggestedAction, OracleTurn } from './types';

export const QUESTION_MAX = 2000;

/**
 * Every entry the assistant may quote: platform constants first, then what
 * staff wrote, then published Help Center articles. A failing read is skipped
 * rather than failing the whole question.
 */
export async function loadEntries(): Promise<KnowledgeEntry[]> {
  const entries: KnowledgeEntry[] = [...coreEntries()];

  try {
    const manual = await prisma.oracleKnowledgeEntry.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { updatedAt: 'desc' },
      take: 300
    });
    for (const row of manual) {
      entries.push({
        id: row.id,
        slug: row.slug,
        titleAr: row.titleAr,
        titleEn: row.titleEn ?? '',
        bodyAr: row.bodyAr,
        bodyEn: row.bodyEn ?? '',
        tags: row.tags ?? [],
        audiences: (row.audiences ?? []) as OracleAudience[],
        source: 'manual'
      });
    }
  } catch {
    /* table missing or database down: the core entries still answer */
  }

  try {
    const articles = await prisma.helpArticle.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { views: 'desc' },
      take: 200
    });
    for (const a of articles) entries.push(entryFromHelpArticle(a));
  } catch {
    /* same */
  }

  return entries;
}

function suggestedActions(args: {
  audience: OracleAudience;
  actionRequest: { requested: boolean; labels: string[] };
  hits: OracleKnowledgeHit[];
}): OracleSuggestedAction[] {
  const out: OracleSuggestedAction[] = [];

  if (args.actionRequest.requested) {
    out.push({
      kind: 'proposal',
      label: 'جهّز طلب موافقة',
      detail: `الإجراء (${args.actionRequest.labels.join('، ')}) مش من صلاحيات المساعد. اطلب من المساعد تجهيز اقتراح، والموافقة قرار بشري مسجّل.`
    });
  }

  if (args.hits.length === 0 || args.audience === 'MEMBER') {
    out.push({
      kind: 'handoff',
      label: 'حوّل لمختص بشري',
      detail: 'التحويل بيفتح تذكرة حقيقية فيها نص المحادثة كامل، فمش هتحتاج تشرح تاني.'
    });
  }

  return out;
}

export async function askOracle(args: {
  question: string;
  audience: OracleAudience;
  viewer: OracleViewerInput | null;
  conversationId?: string | null;
  history?: OracleTurn[];
  /** Tests and previews pass false so nothing is written. */
  persist?: boolean;
  entries?: KnowledgeEntry[];
}): Promise<OracleAnswer> {
  const started = Date.now();
  const question = args.question.trim().slice(0, QUESTION_MAX);
  const persist = args.persist !== false;

  const entries = args.entries ?? (await loadEntries());
  const hits = searchKnowledge({ query: question, entries, audience: args.audience, take: 5 });
  const ctx = await buildOracleContext({ audience: args.audience, viewer: args.viewer });
  const actionRequest = detectActionRequest(question);

  const cfg = await loadAiConfig();
  const system = buildSystemPrompt({ ctx, hits, actionRequest });

  const history = (args.history ?? [])
    .filter((t) => t.role === 'USER' || t.role === 'ASSISTANT')
    .slice(-6)
    .map((t) => ({ role: t.role === 'USER' ? ('user' as const) : ('assistant' as const), content: t.content.slice(0, 1500) }));

  const completion = cfg.key
    ? await completeChat({ system, history, question, temperature: 0.35, maxTokens: 800 })
    : null;

  const fallback = !completion;
  const answerText = completion
    ? completion.text
    : fallbackAnswer({ question, ctx, hits, actionRequest });

  const latencyMs = completion?.latencyMs ?? Date.now() - started;
  const model = completion?.model ?? '';
  const provider = completion ? cfg.label : cfg.key ? cfg.label : 'غير مُعد';

  // ---- record what was said (never what was not done)
  let conversationId = args.conversationId ?? null;
  let messageId: string | null = null;

  if (persist) {
    try {
      if (!conversationId) {
        const created = await createConversation({
          userId: args.viewer?.user.id ?? null,
          audience: args.audience,
          title: titleFromQuestion(question)
        });
        conversationId = created.id;
      }
      await appendMessage({ conversationId, role: 'USER', content: question });
      const saved = await appendMessage({
        conversationId,
        role: 'ASSISTANT',
        content: answerText,
        model: completion ? model : null,
        latencyMs,
        grounded: {
          citations: hits.map((h) => ({ id: h.id, title: h.title, score: h.score, source: h.source })),
          facts: ctx.facts.map((f) => f.label),
          actionRequest: actionRequest.requested ? actionRequest.labels : []
        }
      });
      messageId = saved.id;
    } catch {
      /* a storage failure must not swallow the answer the person is waiting for */
    }
  }

  return {
    answer: answerText,
    live: Boolean(completion),
    provider,
    model,
    latencyMs,
    fallback,
    citations: hits,
    factsUsed: ctx.facts.map((f) => f.label),
    actionsPerformed: [],
    conversationId,
    messageId,
    suggestedActions: suggestedActions({ audience: args.audience, actionRequest, hits })
  };
}

/** Provider status for the UI badge and /admin/oracle/settings. */
export async function oracleStatus() {
  const cfg = await loadAiConfig();
  return {
    configured: Boolean(cfg.key),
    provider: cfg.provider,
    label: cfg.label,
    model: cfg.model,
    source: cfg.source
  };
}
