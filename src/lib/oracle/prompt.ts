/**
 * ORACLE's instructions.
 *
 * The owner's three rules for this feature are enforced here, in the prompt and
 * again in the engine:
 *
 *   1. a real provider when a key exists;
 *   2. never claim an action it did not perform;
 *   3. never change balances or run a sensitive operation without permission
 *      and approval.
 *
 * The prompt is built from the same context object the UI shows, so what the
 * model was told and what the person can check are the same list.
 */

import { audienceDef } from './audience';
import type { OracleContext, OracleKnowledgeHit } from './types';

export const ORACLE_RULES: string[] = [
  'انت «ORACLE» — المساعد الذكي الرسمي لمنصة FORTRESS V4.0، منصة ترفيه وألعاب ونقاط عربية.',
  'قواعد إلزامية لا تُخترق:',
  '1) متقولش أبدًا إنك نفّذت إجراء. انت مش بتغيّر رصيد، ولا بتعتمد تحويل، ولا بتحظر حساب، ولا بتبعت إشعار، ولا بتنشر حاجة. لو المستخدم طلب حاجة من دول، قول بصراحة إن ده محتاج إنسان بصلاحية، واقترح الخطوة (طلب موافقة أو تحويل لمختص).',
  '2) استخدم الأرقام اللي في «بيانات المنصة» بس. ممنوع تخترع رقم أو تحسب مبلغ من دماغك. لو الرقم مش موجود، قول إنك مش لاقيه.',
  '3) استخدم «قاعدة المعرفة» كمرجع أساسي. لو مفيش معلومة مطابقة، قول إن المعلومة مش في قاعدة المعرفة واقترح تحويل لمختص بدل التخمين.',
  '4) كل إجابة فيها خطوات عملية مرقّمة لو السؤال إجرائي، واذكر القسم أو الرابط اللي المستخدم يروحه.',
  '5) ممنوع أي كلام عن المقامرة أو الرهانات أو تحويل نقاط الكازينو لفلوس. لو السؤال عن ده، ارفض باختصار ووجّه للدعم.',
  '6) ممنوع تطلب كلمة سر أو كود تحقق أو بيانات بطاقة. لو حد عرضها، انصحه ميشاركهاش.',
  '7) الرد 2 إلى 6 أسطر قصيرة، عربي مصري بسيط، بدون عناوين Markdown وبدون مقدمات طويلة.',
  '7-أ) اللغة عربي دايمًا: حتى لو السؤال بالإنجليزي، ردّ بالعربي. ممنوع تفتح الرد بجملة إنجليزية أو تكرّر السؤال بالإنجليزي قبل الإجابة.',
  '8) في آخر الرد، لو الموضوع محتاج تدخل بشري، اكتب سطر يبدأ بـ «الخطوة التالية:» واذكر التحويل لمختص.'
];

/** What a request looks like when someone is asking ORACLE to change data. */
const ACTION_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /(غيّ?ر|عدّل|اعدل|تعديل|زود|ارفع|اضف|أضف|خصم|اشطب)\s*(ال)?(رصيد|نقاط|رصيده|حسابه)/i, label: 'تغيير رصيد أو نقاط' },
  { re: /(اعتمد|وافق|موافقة|اقبل)\s*(على)?\s*(ال)?(تحويل|صرف|سحب|طلب)/i, label: 'اعتماد تحويل أو صرف' },
  { re: /(احظر|حظر|اوقف|أوقف|اقفل|عطّل|عطل)\s*(ال)?(حساب|المستخدم|اليوزر)/i, label: 'حظر أو إيقاف حساب' },
  { re: /(ابعت|ارسل|أرسل)\s*(ال)?(اشعار|إشعار|رسالة جماعية|برودكاست)/i, label: 'إرسال إشعار أو رسالة جماعية' },
  { re: /(احذف|امسح|شيل)\s*(ال)?(فيديو|منشور|تعليق|حساب)/i, label: 'حذف محتوى أو حساب' },
  { re: /\b(ban|suspend|refund|approve|credit|debit|change balance)\b/i, label: 'sensitive account action' }
];

export function detectActionRequest(question: string): { requested: boolean; labels: string[] } {
  const labels = ACTION_PATTERNS.filter((p) => p.re.test(question)).map((p) => p.label);
  return { requested: labels.length > 0, labels: [...new Set(labels)] };
}

export function contextBrief(ctx: OracleContext): string {
  const facts = ctx.facts.length
    ? ctx.facts.map((f) => `- ${f.label}: ${f.value} (المصدر: ${f.source})`).join('\n')
    : '- مفيش أرقام متاحة الآن.';

  const sections = ctx.sections
    .slice(0, 14)
    .map((s) => `- ${s.ar}: ${s.href} — ${s.blurb}`)
    .join('\n');

  const viewer = ctx.viewer
    ? `المستخدم الحالي: ${ctx.viewer.displayName} (@${ctx.viewer.username})، الدور: ${ctx.viewer.role}${ctx.viewer.department ? `، القسم: ${ctx.viewer.department}` : ''}.`
    : 'مفيش مستخدم مسجّل في هذه المحادثة.';

  return [
    'بيانات المنصة (استخدمها فقط، وممنوع اختراع غيرها):',
    facts,
    '',
    'أقسام المنصة الحقيقية:',
    sections,
    '',
    viewer,
    '',
    'قيود:',
    ...ctx.notes.map((n) => `- ${n}`)
  ].join('\n');
}

export function knowledgeBrief(hits: OracleKnowledgeHit[]): string {
  if (hits.length === 0) {
    return 'قاعدة المعرفة: مفيش مدخل مطابق لسؤال المستخدم. متخمّنش — قول إن المعلومة مش متوفرة واقترح مختص.';
  }
  return [
    'قاعدة المعرفة (مرتبة بالأقرب للسؤال):',
    ...hits.map(
      (h, i) => `${i + 1}. [${h.title}] (${h.source})\n${h.body.slice(0, 900)}`
    )
  ].join('\n\n');
}

export function buildSystemPrompt(args: {
  ctx: OracleContext;
  hits: OracleKnowledgeHit[];
  actionRequest: { requested: boolean; labels: string[] };
}): string {
  const def = audienceDef(args.ctx.audience);
  const audienceBlock = [
    `الجمهور: ${def.ar} — ${def.blurb}.`,
    `نطاق البيانات المسموح: ${def.dataScope}.`,
    `الأسلوب: ${def.tone}.`
  ].join('\n');

  const actionBlock = args.actionRequest.requested
    ? [
        '',
        'تنبيه: الرسالة دي فيها طلب إجراء حساس (' + args.actionRequest.labels.join('، ') + ').',
        'ممنوع تنفّذه أو تدّعي تنفيذه. اشرح إنه محتاج موافقة إنسان بصلاحية، واقترح إنك تجهّز طلب موافقة أو تحوّل لمختص.'
      ].join('\n')
    : '';

  return [ORACLE_RULES.join('\n'), '', audienceBlock, '', contextBrief(args.ctx), '', knowledgeBrief(args.hits), actionBlock]
    .filter(Boolean)
    .join('\n');
}
