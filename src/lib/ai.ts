/**
 * FORTRESS AI — the platform's own assistant brain.
 *
 * Two layers, on purpose:
 *
 *  1. A live "platform context" built from the real database (levels, points
 *     rules, games, counters, and — when signed in — the viewer's own balance,
 *     tier and progress). The model never invents numbers: every figure it is
 *     allowed to mention is handed to it in the system prompt.
 *
 *  2. A deterministic Arabic fallback that answers the most common questions
 *     from the same context when no model key is configured or the provider is
 *     unreachable. The assistant therefore always works, even on a fresh
 *     deployment with no billing set up.
 */

import { prisma } from './db';
import { VIP_TIERS, vipLevelForPoints, vipProgress, tierForLevel } from './levels';
import { POINTS_RULES, POINTS_PER_EGP, MIN_REDEEM_POINTS } from './points';

export type AiTurn = { role: 'user' | 'assistant'; content: string };

export type AiViewer = {
  id: string;
  username: string;
  displayName: string;
  points: number;
  level: number;
  levelName: string;
  nextThreshold: number | null;
  remaining: number;
};

export type PlatformContext = {
  users: number;
  videos: number;
  creators: number;
  games: number;
  gameTitles: string[];
  viewer: AiViewer | null;
};

const MODEL = () => process.env.OPENAI_MODEL || 'gpt-4o-mini';
const KEY = () => process.env.OPENAI_API_KEY || '';

/** True when a real language model is wired up. The UI uses this for the badge. */
export function aiConfigured(): boolean {
  return Boolean(KEY());
}

/**
 * Snapshot of everything the assistant is allowed to talk about. Kept small
 * (a handful of counts) so it costs almost nothing per request.
 */
export async function loadPlatformContext(viewerId?: string | null): Promise<PlatformContext> {
  const [users, videos, creators, games, viewer] = await Promise.all([
    prisma.user.count().catch(() => 0),
    prisma.video.count({ where: { status: 'PUBLISHED' } }).catch(() => 0),
    prisma.profile.count({ where: { isCreator: true } }).catch(() => 0),
    prisma.game
      .findMany({ where: { active: true }, select: { titleAr: true, titleEn: true }, take: 12 })
      .catch(() => [] as { titleAr: string; titleEn: string }[]),
    viewerId
      ? prisma.user
          .findUnique({
            where: { id: viewerId },
            select: {
              id: true,
              username: true,
              pointsBalance: true,
              profile: { select: { displayName: true } }
            }
          })
          .catch(() => null)
      : Promise.resolve(null)
  ]);

  let aiViewer: AiViewer | null = null;
  if (viewer) {
    const level = vipLevelForPoints(viewer.pointsBalance);
    const tier = tierForLevel(level);
    const progress = vipProgress(viewer.pointsBalance);
    aiViewer = {
      id: viewer.id,
      username: viewer.username,
      displayName: viewer.profile?.displayName || viewer.username,
      points: viewer.pointsBalance,
      level,
      levelName: tier?.name ?? 'بدون مستوى VIP بعد',
      nextThreshold: progress.isMax ? null : progress.nextThreshold,
      remaining: progress.remaining
    };
  }

  return {
    users,
    videos,
    creators,
    games: games.length,
    gameTitles: games.map((g) => g.titleAr || g.titleEn),
    viewer: aiViewer
  };
}

/** Compact Arabic brief the model must treat as the single source of truth. */
export function contextBrief(ctx: PlatformContext): string {
  const tiers = VIP_TIERS.map(
    (t) => `- ${t.name}: من ${t.threshold} نقطة، مضاعف النقاط ×${t.multiplier}`
  ).join('\n');

  const viewer = ctx.viewer
    ? [
        `المستخدم الحالي: ${ctx.viewer.displayName} (@${ctx.viewer.username}).`,
        `رصيده: ${ctx.viewer.points} نقطة. مستواه: ${ctx.viewer.levelName} (VIP ${ctx.viewer.level}).`,
        ctx.viewer.nextThreshold
          ? `المستوى القادم عند ${ctx.viewer.nextThreshold} نقطة، باقي له ${ctx.viewer.remaining} نقطة.`
          : 'هو في أعلى مستوى على المنصة.'
      ].join(' ')
    : 'الزائر غير مسجّل الدخول.';

  return [
    'بيانات المنصة الحقيقية (استخدمها فقط، ممنوع اختراع أرقام أخرى):',
    `- عدد المستخدمين: ${ctx.users}`,
    `- عدد الفيديوهات المنشورة: ${ctx.videos}`,
    `- عدد المبدعين: ${ctx.creators}`,
    `- عدد الألعاب المتاحة: ${ctx.games}${ctx.gameTitles.length ? ` (${ctx.gameTitles.join('، ')})` : ''}`,
    '',
    'مستويات VIP (6 مستويات فقط، ولا يوجد مستوى سابع):',
    tiers,
    '',
    'قواعد النقاط:',
    `- مشاهدة فيديو مؤهلة: ${POINTS_RULES.VIDEO_WATCHED} نقاط (حد أقصى ${POINTS_RULES.MAX_DAILY_WATCH_POINTS} نقطة يوميًا)`,
    `- تسجيل حساب جديد: ${POINTS_RULES.SIGNUP_BONUS} نقطة`,
    `- دخول يومي: ${POINTS_RULES.DAILY_LOGIN} نقاط`,
    `- نشر فيديو: ${POINTS_RULES.VIDEO_PUBLISHED} نقطة`,
    `- إعجاب تستلمه على فيديو: ${POINTS_RULES.VIDEO_LIKE_RECEIVED} نقطة`,
    `- تعليق تستلمه: ${POINTS_RULES.COMMENT_RECEIVED} نقطة`,
    `- إنهاء لعبة: ${POINTS_RULES.GAME_COMPLETED} نقاط (حد أقصى ${POINTS_RULES.MAX_DAILY_GAME_POINTS} نقطة يوميًا)`,
    `- تحويل النقاط: كل ${POINTS_PER_EGP} نقطة = 1 جنيه مصري، والحد الأدنى للتحويل ${MIN_REDEEM_POINTS} نقطة.`,
    '',
    viewer
  ].join('\n');
}

const SYSTEM_PROMPT = [
  'أنت «فورتريس» — المساعد الذكي الرسمي لمنصة FORTRESS V3.0، منصة عربية للفيديو القصير والألعاب وكسب النقاط.',
  'شخصيتك: مصري ودود، واثق، مختصر، وبيساعد بجد. بتتكلم عربي فصيح بسيط مخلوط بالمصري الخفيف.',
  '',
  'قواعد إلزامية:',
  '1) استخدم الأرقام والقواعد الموجودة في «بيانات المنصة» فقط. لو المعلومة مش موجودة قول إنك مش متأكد ومتخترعش.',
  '2) الرد 2 إلى 5 أسطر قصيرة، بدون مقدمات طويلة وبدون تكرار السؤال.',
  '3) لو سأل عن حاجة في المنصة، اديله خطوات عملية مرقّمة باختصار.',
  '4) ممنوع أي كلام عن المقامرة أو الرهانات؛ الكازينو متوقف على المنصة نهائيًا.',
  '5) ممنوع طلب بيانات شخصية أو كلمات مرور.',
  '6) لو السؤال خارج المنصة، جاوب باختصار شديد وارجع للمنصة.',
  '7) لا تستخدم Markdown عناوين؛ استخدم نص عادي مع ترقيم بسيط.'
].join('\n');

/**
 * Ask the model. Returns `null` on any failure so callers can fall back to the
 * deterministic answer instead of showing an error to the user.
 */
export async function askModel(args: {
  question: string;
  history?: AiTurn[];
  ctx: PlatformContext;
  maxTokens?: number;
  temperature?: number;
}): Promise<string | null> {
  const key = KEY();
  if (!key) return null;

  const history = (args.history ?? []).slice(-6).map((t) => ({
    role: t.role,
    content: String(t.content).slice(0, 1200)
  }));

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: MODEL(),
        temperature: args.temperature ?? 0.5,
        max_tokens: args.maxTokens ?? 450,
        messages: [
          { role: 'system', content: `${SYSTEM_PROMPT}\n\n${contextBrief(args.ctx)}` },
          ...history,
          { role: 'user', content: String(args.question).slice(0, 2000) }
        ]
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) return null;

    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text || text.length < 4) return null;
    return text.slice(0, 2000);
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------------- */
/* Deterministic fallback                                                     */
/* ------------------------------------------------------------------------- */

type Rule = { test: RegExp; answer: (ctx: PlatformContext) => string };

const RULES: Rule[] = [
  {
    test: /(vip|مستوي|مستوى|لفل|level|ترقيه|ترقية|درجه|درجة)/i,
    answer: (ctx) => {
      const lines = VIP_TIERS.map((t) => `• ${t.name}: ${t.threshold} نقطة — مضاعف ×${t.multiplier}`);
      const me = ctx.viewer
        ? ctx.viewer.nextThreshold
          ? `\n\nأنت الآن ${ctx.viewer.levelName} بـ ${ctx.viewer.points} نقطة، وباقي لك ${ctx.viewer.remaining} نقطة للوصول لـ ${ctx.viewer.nextThreshold}.`
          : `\n\nأنت الآن ${ctx.viewer.levelName} — أعلى مستوى على المنصة.`
        : '\n\nسجّل دخولك عشان أعرف مستواك الحالي بالظبط.';
      return `فيه 6 مستويات VIP وكل مستوى له حد نقاط ومزايا:\n${lines}${me}\n\nالمزايا بتزيد مع كل مستوى: بدون إعلانات، شارة جنب اسمك، تحليلات، أولوية في الطابور، دعم أسرع، وترويج شهري.`;
    }
  },
  {
    test: /(نقاط|نقطة|نقطه|نقط|points|رصيد|كسب|اكسب|أكسب|زياده|زيادة|فلوس|جنيه)/i,
    answer: (ctx) => {
      const me = ctx.viewer ? `\n\nرصيدك الحالي: ${ctx.viewer.points} نقطة.` : '';
      return `أسرع طرق تجميع النقاط:\n1) شاهد فيديو مؤهل: ${POINTS_RULES.VIDEO_WATCHED} نقاط (حتى ${POINTS_RULES.MAX_DAILY_WATCH_POINTS} يوميًا)\n2) العب وأنهِ لعبة: ${POINTS_RULES.GAME_COMPLETED} نقاط (حتى ${POINTS_RULES.MAX_DAILY_GAME_POINTS} يوميًا)\n3) انشر فيديو: ${POINTS_RULES.VIDEO_PUBLISHED} نقطة\n4) الإعجابات والتعليقات اللي بتستلمها بتضيف نقاط كمان\n\nكل ${POINTS_PER_EGP} نقطة = 1 جنيه، والحد الأدنى للتحويل ${MIN_REDEEM_POINTS} نقطة.${me}`;
    }
  },
  {
    test: /(ارفع|رفع|انشر|نشر|فيديو جديد|upload)/i,
    answer: () =>
      'نشر فيديو على FORTRESS:\n1) اضغط «ارفع فيديو» أو افتح /upload\n2) اختر الملف (أو حط رابط مباشر)\n3) اكتب وصف — وفيه زر «اقترح وصف بالـ AI» يكتبه لك\n4) اختار الخصوصية واضغط نشر\n\nالحد الأقصى للحجم بيظهر لك فوق تلقائيًا، والفيديو بيتخزن على مزود خارجي مش على السيرفر.'
  },
  {
    test: /(لعبه|لعبة|العاب|ألعاب|games|اركيد|أركيد)/i,
    answer: (ctx) =>
      `عندنا ${ctx.games} ألعاب بمحرك Canvas حقيقي${ctx.gameTitles.length ? `: ${ctx.gameTitles.join('، ')}` : ''}.\nكل لعبة بتدي ${POINTS_RULES.GAME_COMPLETED} نقاط عند الإنهاء، وبحد أقصى ${POINTS_RULES.MAX_DAILY_GAME_POINTS} نقطة يوميًا. النقاط بتدخل في ترتيبك ومستوى الـ VIP.`
  },
  {
    test: /(فلوس|جنيه|سحب|تحويل|محفظه|محفظة|wallet|payout)/i,
    answer: () =>
      `المحفظة: كل ${POINTS_PER_EGP} نقطة = 1 جنيه مصري، والحد الأدنى للتحويل ${MIN_REDEEM_POINTS} نقطة.\nافتح /wallet تشوف رصيدك وسجل العمليات، واطلب التحويل من نفس الصفحة. التحويلات بتُراجع يدويًا للأمان.`
  },
  {
    test: /(بريميوم|premium|باقه|باقة|اشتراك)/i,
    answer: () =>
      'الباقات في /premium بتفتح مزايا إضافية فوق مستوى الـ VIP: بدون إعلانات، شارة، وأولوية في الظهور. لو مش محتاجها، مستوى VIP بيوصلك لنفس المزايا الأساسية بالمجان عن طريق النقاط.'
  },
  {
    test: /(مشاهده|مشاهدة|فيديو|شورتس|shorts)/i,
    answer: (ctx) =>
      `فيه ${ctx.videos} فيديو منشور على المنصة. اضغط على أي فيديو يفتح لك في صفحته الخاصة على /v/…، والفيديوهات اللي شفتها قبل كده بتتشال من الشورتس تلقائيًا عشان تشوف حاجة جديدة كل مرة.`
  },
  {
    test: /(حساب|تسجيل|سجل|register|دخول|login)/i,
    answer: () =>
      `إنشاء حساب: من /register، وبتحصل على ${POINTS_RULES.SIGNUP_BONUS} نقطة ترحيب فورًا + ${POINTS_RULES.DAILY_LOGIN} نقاط على كل دخول يومي.\nنسيت كلمة السر؟ من /forgot-password بيوصلك رابط على بريدك.`
  }
];

/** Rule-based Arabic answer used when the model is unavailable. */
export function fallbackAnswer(question: string, ctx: PlatformContext): string {
  const q = question.trim();
  for (const rule of RULES) {
    if (rule.test.test(q)) return rule.answer(ctx);
  }
  const me = ctx.viewer
    ? `رصيدك ${ctx.viewer.points} نقطة ومستواك ${ctx.viewer.levelName}.`
    : 'سجّل دخولك عشان أقدر أتابع نقاطك ومستواك.';
  return [
    `أنا «فورتريس» — مساعد المنصة الذكي. عندنا ${ctx.videos} فيديو و${ctx.games} لعبة و${ctx.creators} صانع محتوى.`,
    me,
    'أقدر أساعدك في:',
    `1) النقاط: ${POINTS_RULES.VIDEO_WATCHED} نقطة لكل فيديو مؤهل، ${POINTS_RULES.GAME_COMPLETED} لكل لعبة، ${POINTS_RULES.VIDEO_PUBLISHED} لكل فيديو تنشره.`,
    `2) VIP: 6 مستويات تبدأ من ${VIP_TIERS[0]?.threshold ?? 1000} نقطة.`,
    `3) المحفظة: كل ${POINTS_PER_EGP} نقطة = 1 جنيه، والحد الأدنى ${MIN_REDEEM_POINTS} نقطة.`,
    'اسألني مثلًا: «إزاي أوصل VIP 3؟» أو «إزاي أكسب نقاط أسرع؟» أو «إزاي أرفع فيديو؟»'
  ].join('\n');
}

/* ------------------------------------------------------------------------- */
/* Caption writer                                                             */
/* ------------------------------------------------------------------------- */

export type CaptionSuggestion = { caption: string; hashtags: string[] };

const STOP = new Set([
  'من', 'في', 'على', 'عن', 'إلى', 'الى', 'مع', 'هذا', 'هذه', 'اللي', 'التي', 'هو', 'هي', 'كان', 'كانت'
]);

/** Pull plausible hashtags out of the draft text, Arabic first. */
function deriveHashtags(text: string, extra: string[] = []): string[] {
  const words = text
    .replace(/[#@]/g, ' ')
    .split(/[^\p{L}\p{N}]+/u)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !STOP.has(w));

  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);
  const ranked = [...freq.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w);

  const out: string[] = [];
  for (const tag of [...extra, ...ranked, 'FORTRESS', 'شورتس', 'ترفيه']) {
    const clean = tag.replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 24);
    if (clean.length >= 3 && !out.includes(clean)) out.push(clean);
    if (out.length >= 6) break;
  }
  return out;
}

/**
 * Rewrite a rough caption into something a creator would actually publish.
 * Falls back to a clean, well-structured Arabic caption when no model is set.
 */
export async function suggestCaption(args: {
  draft: string;
  kind?: string;
  ctx: PlatformContext;
}): Promise<CaptionSuggestion> {
  const draft = args.draft.trim().slice(0, 600);
  const kindHint = args.kind === 'game' ? 'لعبة' : args.kind === 'tips' ? 'نصيحة' : 'فيديو';

  const modelText = await askModel({
    ctx: args.ctx,
    temperature: 0.8,
    maxTokens: 300,
    question: [
      `اكتب وصف ${kindHint} قصير لمنصة FORTRESS بناءً على المسودة التالية.`,
      `المسودة: ${draft || '(فاضية — اكتب وصف عام جذاب لفيديو قصير)'}`,
      '',
      'الشروط: سطر أول جذاب (حد أقصى 70 حرف)، ثم سطر أو سطرين فايدة واضحة، ثم سطر دعوة واحدة.',
      'ممنوع اختراع أرقام أو أسماء. ممنوع أكتر من 3 إيموجي. ممنوع هاشتاجات داخل الوصف.',
      'بعد الوصف، اكتب سطر أخير يبدأ بـ "HASHTAGS:" ويحتوي 5 هاشتاجات عربية مفصولة بمسافة.'
    ].join('\n')
  });

  if (modelText) {
    const [bodyPart, tagPart] = modelText.split(/HASHTAGS:/i);
    const caption = (bodyPart ?? '').trim().slice(0, 600);
    const tags = (tagPart ?? '')
      .split(/\s+/)
      .map((t) => t.replace(/[^\p{L}\p{N}_]/gu, ''))
      .filter((t) => t.length >= 3)
      .slice(0, 6);
    if (caption.length >= 20) {
      return { caption, hashtags: tags.length ? tags : deriveHashtags(draft) };
    }
  }

  // Deterministic fallback — still genuinely usable, never a placeholder.
  const seed = draft || 'فيديو قصير جديد على FORTRESS';
  const firstLine = seed.split(/[.!؟\n]/)[0]!.trim().slice(0, 70) || seed.slice(0, 70);
  const caption = [
    firstLine,
    '',
    'شوف الفيديو كامل على FORTRESS — منصة الفيديو القصير والألعاب والنقاط.',
    'لو عجبك، اعمل لايك وشارك الرابط مع أصحابك 👇'
  ].join('\n');

  return { caption, hashtags: deriveHashtags(seed) };
}
