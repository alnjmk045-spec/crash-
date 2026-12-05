/**
 * The deterministic answer, used when no model key is configured or the
 * provider fails.
 *
 * It answers from the knowledge base only. It never improvises, never quotes a
 * number that was not handed to it, and never claims to have done anything. If
 * the knowledge base has nothing, it says so and points at a human.
 */

import type { OracleContext, OracleKnowledgeHit } from './types';

const MAX_BODY = 900;

function trimBody(body: string): string {
  const clean = body.trim();
  if (clean.length <= MAX_BODY) return clean;
  const cut = clean.slice(0, MAX_BODY);
  const lastBreak = Math.max(cut.lastIndexOf('\n'), cut.lastIndexOf('.'));
  return (lastBreak > 200 ? cut.slice(0, lastBreak) : cut).trim() + '…';
}

export function fallbackAnswer(args: {
  question: string;
  ctx: OracleContext;
  hits: OracleKnowledgeHit[];
  actionRequest: { requested: boolean; labels: string[] };
}): string {
  const { ctx, hits } = args;

  const actionNote = args.actionRequest.requested
    ? `\n\nاللي طلبته (${args.actionRequest.labels.join('، ')}) مش من صلاحياتي: أنا مبعملش تغييرات على البيانات. أقدر أجهّز طلب موافقة، والقرار بيرجع لإنسان بصلاحية.`
    : '';

  if (hits.length > 0) {
    const top = hits[0]!;
    const extra = hits
      .slice(1, 3)
      .map((h) => `• ${h.title}`)
      .join('\n');
    return [
      trimBody(top.body),
      '',
      `المصدر: ${top.title} — ${top.source}.`,
      extra ? `وممكن يفيدك كمان:\n${extra}` : '',
      actionNote
    ]
      .filter(Boolean)
      .join('\n')
      .trim();
  }

  const places = ctx.sections
    .filter((s) => ['help', 'support', 'wallet', 'earn', 'games', 'account', 'admin-tickets', 'admin-reports'].includes(s.key))
    .slice(0, 3)
    .map((s) => `• ${s.ar}: ${s.href}`)
    .join('\n');

  return [
    'المعلومة دي مش موجودة في قاعدة معرفة المنصة، ومش هخمّن.',
    places ? `الأقرب لسؤالك:\n${places}` : '',
    'لو محتاج إجابة مؤكدة، حوّل المحادثة لمختص بشري — بيتفتح تذكرة فيها نص المحادثة كامل.',
    actionNote
  ]
    .filter(Boolean)
    .join('\n\n')
    .trim();
}
