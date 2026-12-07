/**
 * ORACLE's knowledge layer.
 *
 * Three sources, in this order of trust:
 *
 *  1. Facts computed from the platform's own constants (points rules, VIP
 *     ladder, wallet maths). These can never drift from the code that pays out.
 *  2. Entries staff write in /admin/oracle/knowledge.
 *  3. Published Help Center articles, which already exist for members.
 *
 * Search is a deterministic scored keyword match over normalised Arabic and
 * English. No external search service, no invented results: a query that
 * matches nothing returns nothing, and the assistant has to say so.
 */

import { POINTS_RULES } from '@/lib/points-rules';
import { VIP_TIERS } from '@/lib/levels';
import { MIN_REDEEM_POINTS, POINTS_PER_EGP } from '@/lib/points';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';
import type { OracleAudience, OracleKnowledgeHit, OracleSection } from './types';

/** Real pages of the platform. Every href here exists in src/app. */
export const PLATFORM_SECTIONS: OracleSection[] = ([
  { key: 'home', ar: 'الرئيسية', en: 'Home', href: '/', blurb: 'الصفحة الأولى وملخص اليوم', audience: 'MEMBER' },
  { key: 'shorts', ar: 'الشورتس', en: 'Shorts', href: '/shorts', blurb: 'الفيديوهات القصيرة', audience: 'MEMBER' },
  { key: 'games', ar: 'الألعاب', en: 'Games', href: '/games', blurb: 'ألعاب المهارة بنقاط', audience: 'MEMBER' },
  { key: 'earn', ar: 'اكسب', en: 'Earn', href: '/earn', blurb: 'كل طرق كسب النقاط', audience: 'MEMBER' },
  { key: 'tasks', ar: 'المهام', en: 'Tasks', href: '/tasks', blurb: 'مهام يومية وأسبوعية', audience: 'MEMBER' },
  { key: 'rewards', ar: 'المكافآت', en: 'Rewards', href: '/rewards', blurb: 'المكافآت والاستبدال', audience: 'MEMBER' },
  { key: 'wallet', ar: 'المحفظة', en: 'Wallet', href: '/wallet', blurb: 'الرصيد وطلبات التحويل', audience: 'MEMBER' },
  { key: 'vip', ar: 'عضوية VIP', en: 'VIP', href: '/vip', blurb: 'المستويات والمزايا', audience: 'MEMBER' },
  { key: 'premium', ar: 'البريميوم', en: 'Premium', href: '/premium', blurb: 'الباقات المدفوعة', audience: 'MEMBER' },
  { key: 'creators', ar: 'المبدعون', en: 'Creators', href: '/creators', blurb: 'دليل صنّاع المحتوى', audience: 'MEMBER' },
  { key: 'studio', ar: 'الاستوديو', en: 'Studio', href: '/studio', blurb: 'أدوات صانع المحتوى', audience: 'MEMBER' },
  { key: 'upload', ar: 'ارفع فيديو', en: 'Upload', href: '/upload', blurb: 'نشر فيديو جديد', audience: 'MEMBER' },
  { key: 'community', ar: 'المجتمع', en: 'Community', href: '/community', blurb: 'منشورات الأعضاء', audience: 'MEMBER' },
  { key: 'messages', ar: 'الرسائل', en: 'Messages', href: '/messages', blurb: 'المحادثات الخاصة', audience: 'MEMBER' },
  { key: 'notifications', ar: 'الإشعارات', en: 'Notifications', href: '/notifications', blurb: 'تنبيهات حسابك', audience: 'MEMBER' },
  { key: 'achievements', ar: 'الإنجازات', en: 'Achievements', href: '/achievements', blurb: 'الأوسمة والشارات', audience: 'MEMBER' },
  { key: 'leaderboard', ar: 'المتصدرون', en: 'Leaderboard', href: '/leaderboard', blurb: 'ترتيب النقاط', audience: 'MEMBER' },
  { key: 'help', ar: 'مركز المساعدة', en: 'Help Center', href: '/help', blurb: 'مقالات مساعدة منشورة', audience: 'MEMBER' },
  { key: 'support', ar: 'الدعم', en: 'Support', href: '/support', blurb: 'فتح تذكرة والتحدث مع الدعم', audience: 'MEMBER' },
  { key: 'account', ar: 'الحساب', en: 'Account', href: '/account', blurb: 'الأمان والأجهزة وكلمة السر', audience: 'MEMBER' },
  { key: 'settings', ar: 'الإعدادات', en: 'Settings', href: '/settings', blurb: 'تفضيلات الحساب', audience: 'MEMBER' },
  { key: 'download', ar: 'تحميل التطبيق', en: 'Android app', href: '/download', blurb: 'تطبيق أندرويد مع إشعارات', audience: 'MEMBER' },
  { key: 'admin-tickets', ar: 'تذاكر الدعم', en: 'Tickets', href: '/admin/tickets', blurb: 'طابور التذاكر للموظفين', audience: 'STAFF' },
  { key: 'admin-reports', ar: 'البلاغات', en: 'Reports', href: '/admin/reports', blurb: 'بلاغات الأعضاء', audience: 'STAFF' },
  { key: 'admin-daily', ar: 'التقارير اليومية', en: 'Daily reports', href: '/admin/daily', blurb: 'تقرير وحضور الموظفين', audience: 'STAFF' },
  { key: 'admin-command', ar: 'مركز القيادة', en: 'Command center', href: '/admin/command', blurb: 'شاشات المراقبة الحية', audience: 'SUPERVISOR' },
  { key: 'admin-supervisor', ar: 'لوحة المشرف', en: 'Supervisor board', href: '/admin/supervisor', blurb: 'إشراف للقراءة فقط', audience: 'SUPERVISOR' },
  { key: 'admin-balance-requests', ar: 'طلبات الرصيد', en: 'Balance requests', href: '/admin/balance-requests', blurb: 'طلبات تحتاج موافقة', audience: 'SUPERVISOR' },
  { key: 'admin-payouts', ar: 'طلبات الصرف', en: 'Payouts', href: '/admin/payouts', blurb: 'مراجعة التحويلات', audience: 'MANAGEMENT' },
  { key: 'admin-revenue', ar: 'الإيرادات', en: 'Revenue', href: '/admin/revenue', blurb: 'أرقام الإيرادات', audience: 'MANAGEMENT' },
  { key: 'admin-audit', ar: 'سجل العمليات', en: 'Audit log', href: '/admin/audit', blurb: 'كل عملية حساسة مسجّلة', audience: 'MANAGEMENT' }
] as OracleSection[]).filter((s) => LEADERBOARD_ENABLED || s.href !== '/leaderboard');

export function sectionsFor(audience: OracleAudience): OracleSection[] {
  const order: OracleAudience[] = ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'];
  const ceiling = order.indexOf(audience);
  return PLATFORM_SECTIONS.filter((s) => order.indexOf(s.audience) <= ceiling);
}

/* --------------------------------------------------------------- entries */

export type KnowledgeEntry = {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn?: string;
  tags: string[];
  audiences: OracleAudience[];
  source: 'core' | 'manual' | 'help';
};

const ALL: OracleAudience[] = ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'];

function money(n: number): string {
  return n.toLocaleString('en-US');
}

/** Entries derived from the code that actually pays out. */
export function coreEntries(): KnowledgeEntry[] {
  const vipLines = VIP_TIERS.map((t) => `${t.name}: من ${money(t.threshold)} نقطة، مضاعف ×${t.multiplier}`).join('\n');

  return [
    {
      id: 'core:points',
      slug: 'points-how-to-earn',
      titleAr: 'إزاي تكسب نقاط على فورتريس',
      titleEn: 'How points are earned',
      bodyAr: [
        `مشاهدة فيديو مؤهل: ${POINTS_RULES.VIDEO_WATCHED} نقاط (بحد أقصى ${POINTS_RULES.MAX_DAILY_WATCH_POINTS} نقطة في اليوم).`,
        `إنهاء لعبة: ${POINTS_RULES.GAME_COMPLETED} نقاط (بحد أقصى ${POINTS_RULES.MAX_DAILY_GAME_POINTS} نقطة في اليوم).`,
        `تسجيل حساب جديد: ${POINTS_RULES.SIGNUP_BONUS} نقطة.`,
        `دخول يومي: ${POINTS_RULES.DAILY_LOGIN} نقاط.`,
        `نشر فيديو: ${POINTS_RULES.VIDEO_PUBLISHED} نقطة.`,
        `إعجاب تستلمه على فيديو: ${POINTS_RULES.VIDEO_LIKE_RECEIVED} نقطة، وتعليق تستلمه: ${POINTS_RULES.COMMENT_RECEIVED} نقطة.`,
        'كل الطرق في صفحة /earn، والمهام اليومية والأسبوعية في /tasks.'
      ].join('\n'),
      tags: ['نقاط', 'كسب', 'points', 'earn', 'مكافآت'],
      audiences: ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'],
      source: 'core'
    },
    {
      id: 'core:vip',
      slug: 'vip-levels',
      titleAr: 'مستويات VIP الستة',
      titleEn: 'The six VIP levels',
      bodyAr: [`فيه 6 مستويات VIP بس، وكل مستوى له حد نقاط ومزايا:`, vipLines, 'المزايا بتزيد مع كل مستوى، والتفاصيل في /vip.'].join('\n'),
      tags: ['vip', 'مستوى', 'level', 'ترقية'],
      audiences: ALL,
      source: 'core'
    },
    {
      id: 'core:wallet',
      slug: 'wallet-and-withdrawals',
      titleAr: 'المحفظة والتحويل',
      titleEn: 'Wallet and withdrawals',
      bodyAr: [
        `كل ${POINTS_PER_EGP} نقطة = 1 جنيه مصري.`,
        `الحد الأدنى لطلب التحويل ${money(MIN_REDEEM_POINTS)} نقطة.`,
        // Member-facing copy rule: rate and minimum only. No payout-review or approval promises.
        'التحويل من النقاط إلى أرباح بيتعمل من /wallet.',
        'المساعد الذكي مبيغيّرش أي رصيد ومبيعتمدش أي تحويل — ده قرار بشري دائمًا.'
      ].join('\n'),
      tags: ['محفظة', 'سحب', 'تحويل', 'wallet', 'withdraw', 'فلوس'],
      audiences: ALL,
      source: 'core'
    },
    {
      id: 'core:account',
      slug: 'account-and-security',
      titleAr: 'الحساب والأمان',
      titleEn: 'Account and security',
      bodyAr: [
        'تغيير كلمة السر من /account، ونسيتها؟ من /forgot-password بيوصلك رابط على بريدك.',
        'التحقق بخطوتين (2FA) متاح لكل الحسابات وإلزامي لحسابات الإدارة.',
        'الأجهزة المتصلة بتظهر في /account وتقدر تخرج منها في أي وقت.',
        'مفيش حد من الفريق بيطلب منك كلمة السر أو كود التحقق — لو حد طلبها، ده محاولة نصب.'
      ].join('\n'),
      tags: ['حساب', 'أمان', 'كلمة السر', '2fa', 'login'],
      audiences: ALL,
      source: 'core'
    },
    {
      id: 'core:upload',
      slug: 'publishing-a-video',
      titleAr: 'نشر فيديو',
      titleEn: 'Publishing a video',
      bodyAr: [
        'من /upload: اختر الملف أو حط رابط مباشر، اكتب وصف (فيه زر اقتراح وصف بالـ AI)، اختار الخصوصية، واضغط نشر.',
        'الفيديو بيتخزن على مزود خارجي، والحد الأقصى للحجم بيظهر في الصفحة.',
        'بعد النشر بتظهر في /shorts وصفحتك، وبتاخد نقاط النشر.'
      ].join('\n'),
      tags: ['فيديو', 'نشر', 'upload', 'رفع', 'شورتس'],
      audiences: ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'],
      source: 'core'
    },
    {
      id: 'core:games',
      slug: 'games-and-points',
      titleAr: 'الألعاب ونقاطها',
      titleEn: 'Games and their points',
      bodyAr: [
        'ألعاب المهارة (شطرنج، سودوكو، ضامة وغيرها) في /games.',
        `كل لعبة بتنهيها بتدي ${POINTS_RULES.GAME_COMPLETED} نقاط، وبحد أقصى ${POINTS_RULES.MAX_DAILY_GAME_POINTS} نقطة في اليوم.`,
        'النقاط بتتضاف تلقائيًا في رصيدك وتظهر في سجل النقاط.'
      ].join('\n'),
      tags: ['ألعاب', 'games', 'نقاط'],
      audiences: ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'],
      source: 'core'
    },
    {
      id: 'core:support',
      slug: 'getting-human-help',
      titleAr: 'إزاي توصل لحد بشري',
      titleEn: 'How to reach a human',
      bodyAr: [
        'المساعد الذكي بيجاوب من قاعدة معرفة المنصة. لو مشكلة حساب أو فلوس أو قرار إداري، اطلب تحويل لمختص.',
        'التحويل بيفتح تذكرة حقيقية فيها نص المحادثة كامل، فمش هتحتاج تشرح تاني.',
        'التذاكر في /support، وبتوصلك إشعارات على حالة التذكرة، وتقدر تقيّم الخدمة بعد الإغلاق.'
      ].join('\n'),
      tags: ['دعم', 'تذكرة', 'تحويل', 'support', 'human'],
      audiences: ALL,
      source: 'core'
    },
    {
      id: 'core:oracle',
      slug: 'what-oracle-can-do',
      titleAr: 'المساعد الذكي بيعمل إيه ومبيعملش إيه',
      titleEn: 'What ORACLE does and does not do',
      bodyAr: [
        'بيعمل: يجاوب من قاعدة المعرفة والأرقام الحقيقية، يشرح الخدمات، يلخّص محادثة، يصنّف شكوى، يحلّل بلاغات وتقارير، يلاقي مشاكل تقنية ويقترح حلول، ويحوّل لإنسان.',
        'مبيعملش: مبيغيّرش رصيد، مبيعتمدش تحويل، مبيحظرش حساب، مبيبعتش إشعارات، ومبينفّذش أي عملية حساسة.',
        'أي إجراء مطلوب بيتحوّل لاقتراح مكتوب، والموافقة عليه قرار بشري مسجّل باسم صاحبه.'
      ].join('\n'),
      tags: ['oracle', 'مساعد', 'صلاحيات', 'حدود'],
      audiences: ALL,
      source: 'core'
    },
    {
      id: 'core:staff-ticket',
      slug: 'staff-handling-a-ticket',
      titleAr: 'إجراءات التذكرة للموظف',
      titleEn: 'Staff ticket procedure',
      bodyAr: [
        'افتح /admin/tickets، خد تذكرة من الطابور أو المحوّلة لقسمك.',
        'اقرأ سجل المحادثة كامل قبل الرد — المساعد بيحوّل النص كامل مع التذكرة.',
        'لو الموضوع مش قسمك، حوّلها للقسم الصح من داخل التذكرة (التحويل بيتسجل باسمك).',
        'بعد الإغلاق العضو بيقيّم الخدمة، والتقييم بيتحسب على اسمك.'
      ].join('\n'),
      tags: ['تذاكر', 'موظف', 'دعم', 'تحويل'],
      audiences: ['STAFF', 'SUPERVISOR', 'MANAGEMENT'],
      source: 'core'
    },
    {
      id: 'core:staff-shift',
      slug: 'staff-shifts-and-notifications',
      titleAr: 'مواعيد العمل والإشعارات',
      titleEn: 'Shifts and notifications',
      bodyAr: [
        'مواعيد العمل بتتحدد لكل حساب في /admin/staff بتوقيت القاهرة.',
        'إشعارات تذاكر الدعم بتوصل بس للموظفين اللي في الشيفت ومتصلين.',
        'المالك بيوصله كل شيء دايمًا. لو مش بتوصلك إشعارات، راجع شيفتك الأول.'
      ].join('\n'),
      tags: ['شيفت', 'مواعيد', 'إشعارات', 'موظف'],
      audiences: ['STAFF', 'SUPERVISOR', 'MANAGEMENT'],
      source: 'core'
    },
    {
      id: 'core:money-approval',
      slug: 'money-needs-two-people',
      titleAr: 'أي تغيير في الرصيد محتاج موافقة',
      titleEn: 'Money changes need approval',
      bodyAr: [
        'الموظف بيعمل طلب رصيد، ومش بيعتمده بنفسه أبدًا.',
        'المشرف بيعتمد، والموافقة بتتسجل باسم صاحبها في سجل العمليات.',
        'مفيش موظف بيوافق على طلبه، ومفيش اعتماد من غير صلاحية صريحة.',
        'المساعد الذكي بيجهّز الطلب، ومبيعتمدوش.'
      ].join('\n'),
      tags: ['رصيد', 'موافقة', 'مالي', 'صلاحيات'],
      audiences: ['STAFF', 'SUPERVISOR', 'MANAGEMENT'],
      source: 'core'
    }
  ];
}

/* ----------------------------------------------------------------- search */

const AR_NORMALISE: [RegExp, string][] = [
  [/[أإآا]/g, 'ا'],
  [/ى/g, 'ي'],
  [/ة/g, 'ه'],
  [/[ًٌٍَُِّْ]/g, ''],
  [/ـ/g, '']
];

/** Lowercase, strip diacritics and unify Arabic letter shapes. */
export function normalise(text: string): string {
  let out = text.toLowerCase();
  for (const [re, rep] of AR_NORMALISE) out = out.replace(re, rep);
  return out;
}

const STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'this', 'that', 'how', 'what', 'why', 'are', 'can', 'you', 'your',
  'my', 'me', 'we', 'our', 'it', 'is', 'of', 'to', 'in', 'on', 'at', 'do', 'does', 'should', 'i',
  'من', 'في', 'علي', 'عن', 'الي', 'هو', 'هي', 'انا', 'كيف', 'ايه', 'ازاي', 'هل', 'يا', 'بس', 'عايز', 'عاوز'
]);

export function oracleTokens(q: string): string[] {
  return normalise(q)
    .split(/[^\p{L}\p{N}_]+/u)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP.has(t))
    .slice(0, 12);
}

export type Scorable = {
  titleAr: string;
  titleEn?: string | null;
  bodyAr: string;
  bodyEn?: string | null;
  tags: string[];
};

/** Title hits beat tag hits beat body hits. Deterministic and unit-tested. */
export function scoreEntry(query: string, entry: Scorable): number {
  const tokens = oracleTokens(query);
  if (tokens.length === 0) return 0;
  const title = normalise(`${entry.titleAr} ${entry.titleEn ?? ''}`);
  const tags = normalise(entry.tags.join(' '));
  const body = normalise(`${entry.bodyAr} ${entry.bodyEn ?? ''}`);

  let score = 0;
  for (const t of tokens) {
    if (title.includes(t)) score += 6;
    if (tags.includes(t)) score += 4;
    if (body.includes(t)) score += 1;
  }
  return score;
}

export function searchKnowledge(args: {
  query: string;
  entries: KnowledgeEntry[];
  audience: OracleAudience;
  take?: number;
}): OracleKnowledgeHit[] {
  const take = Math.min(Math.max(args.take ?? 5, 1), 12);
  return args.entries
    .filter((e) => e.audiences.includes(args.audience))
    .map((e) => ({ entry: e, score: scoreEntry(args.query, e) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.slug.localeCompare(b.entry.slug))
    .slice(0, take)
    .map((x) => ({
      id: x.entry.id,
      title: x.entry.titleAr,
      body: x.entry.bodyAr,
      source: x.entry.source === 'help' ? 'مقال في مركز المساعدة' : x.entry.source === 'manual' ? 'قاعدة معرفة ORACLE' : 'قواعد المنصة',
      score: x.score,
      tags: x.entry.tags
    }));
}

/** Help Center row → knowledge entry. */
export function entryFromHelpArticle(a: {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  tags: string[];
}): KnowledgeEntry {
  return {
    id: `help:${a.id}`,
    slug: a.slug,
    titleAr: a.titleAr,
    titleEn: a.titleEn,
    bodyAr: a.bodyAr,
    bodyEn: a.bodyEn,
    tags: a.tags ?? [],
    audiences: ALL,
    source: 'help'
  };
}
