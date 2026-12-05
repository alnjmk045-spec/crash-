/**
 * ORACLE's analytical half: complaints, reports, performance, technical health
 * and task distribution.
 *
 * Every function here reads real rows and returns both the numbers and the
 * sentence a person can act on. Nothing is written back to the platform: a
 * recommendation that would change data becomes a proposal (proposals.ts).
 */

import { prisma } from '@/lib/db';
import { loadAiConfig } from '@/lib/aiConfig';
import { completeChat } from '@/lib/ai';
import { cairoDateKey } from '@/lib/staff-daily';
import type { OracleTurn } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

/* ------------------------------------------------------------ complaints */

export type ComplaintCategory = 'payments' | 'account' | 'content' | 'technical' | 'ads' | 'abuse' | 'other';

export const COMPLAINT_CATEGORIES: { key: ComplaintCategory; ar: string; keywords: string[] }[] = [
  {
    key: 'payments',
    ar: 'فلوس ومحفظة',
    keywords: ['رصيد', 'نقاط', 'سحب', 'تحويل', 'فلوس', 'مبلغ', 'مخصوم', 'مسحوب', 'استرداد', 'refund', 'payout', 'balance', 'points', 'withdraw']
  },
  {
    key: 'account',
    ar: 'حساب ودخول',
    keywords: ['حساب', 'دخول', 'كلمة السر', 'باسورد', 'تسجيل', 'ايميل', 'بريد', '2fa', 'login', 'password', 'account', 'email']
  },
  {
    key: 'content',
    ar: 'محتوى وفيديو',
    keywords: ['فيديو', 'منشور', 'تعليق', 'شورتس', 'رفع', 'نشر', 'content', 'video', 'post', 'comment', 'upload']
  },
  {
    key: 'technical',
    ar: 'مشكلة تقنية',
    keywords: ['مش شغال', 'بيقفل', 'بطيء', 'خطأ', 'error', 'crash', 'bug', 'تحميل', 'لسه بيلف', 'مش بيفتح', 'app']
  },
  {
    key: 'ads',
    ar: 'إعلانات وحملات',
    keywords: ['اعلان', 'إعلان', 'حملة', 'ads', 'campaign', 'advertiser', 'impression']
  },
  {
    key: 'abuse',
    ar: 'إساءة وسلوك',
    keywords: ['سب', 'اهانة', 'إهانة', 'تحرش', 'تهديد', 'نصب', 'احتيال', 'abuse', 'harass', 'scam', 'threat']
  }
];

const SEVERE = /(مخصوم|مسحوب|ضاع|مش لاقي فلوسي|نصب|احتيال|تهديد|تحرش|scam|fraud)/i;

export function classifyComplaint(text: string): {
  category: ComplaintCategory;
  label: string;
  severity: 'low' | 'medium' | 'high';
  matches: string[];
  confidence: number;
} {
  const lower = text.toLowerCase();
  const scored = COMPLAINT_CATEGORIES.map((c) => ({
    key: c.key,
    ar: c.ar,
    matches: c.keywords.filter((k) => lower.includes(k.toLowerCase()))
  })).sort((a, b) => b.matches.length - a.matches.length);

  const best = scored[0];
  const category: ComplaintCategory = best && best.matches.length > 0 ? best.key : 'other';
  const label = best && best.matches.length > 0 ? best.ar : 'غير مصنّف';
  const confidence = best && best.matches.length > 0 ? Math.min(1, 0.4 + best.matches.length * 0.15) : 0.2;

  const severity: 'low' | 'medium' | 'high' =
    SEVERE.test(text) || (category === 'payments' && best.matches.length >= 2)
      ? 'high'
      : category === 'other'
        ? 'low'
        : 'medium';

  return { category, label, severity, matches: best?.matches ?? [], confidence };
}

/* --------------------------------------------------------------- reports */

export type ReportAnalysis = {
  window: number;
  total: number;
  byStatus: { status: string; count: number }[];
  byTarget: { target: string; count: number }[];
  topReasons: { reason: string; count: number }[];
  oldestOpen: { id: string; reason: string; createdAt: string; ageHours: number } | null;
  perDay: { day: string; count: number }[];
  findings: string[];
  live: boolean;
};

export async function analyseReports(days = 14): Promise<ReportAnalysis> {
  const since = new Date(Date.now() - days * DAY_MS);

  const [byStatus, byTarget, byReason, oldest, recent] = await Promise.all([
    prisma.report.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.report.groupBy({ by: ['targetType'], _count: { _all: true } }),
    prisma.report.groupBy({ by: ['reason'], _count: { _all: true }, orderBy: { _count: { reason: 'desc' } }, take: 5 }),
    prisma.report.findFirst({ where: { status: 'OPEN' }, orderBy: { createdAt: 'asc' } }),
    prisma.report.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true }, take: 3000 })
  ]);

  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const key = new Date(Date.now() - i * DAY_MS).toISOString().slice(0, 10);
    buckets.set(key, 0);
  }
  for (const r of recent) {
    const key = r.createdAt.toISOString().slice(0, 10);
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }

  const total = byStatus.reduce((a, b) => a + b._count._all, 0);
  const open = byStatus.find((s) => s.status === 'OPEN')?._count._all ?? 0;
  const findings: string[] = [];

  if (total === 0) findings.push('مفيش بلاغات مسجّلة خالص — مفيش حاجة تتحلل.');
  else {
    findings.push(`${total} بلاغ في النظام، منهم ${open} لسه مفتوح.`);
    if (oldest) {
      const ageHours = Math.round((Date.now() - oldest.createdAt.getTime()) / (60 * 60 * 1000));
      findings.push(`أقدم بلاغ مفتوح عمره ${ageHours} ساعة (${oldest.reason}).`);
      if (ageHours > 48) findings.push('ده تعدّى 48 ساعة — يستحق تصعيد لمشرف.');
    }
    const topReason = byReason[0];
    if (topReason) findings.push(`أكتر سبب متكرر: ${topReason.reason} (${topReason._count._all} بلاغ).`);
  }

  return {
    window: days,
    total,
    byStatus: byStatus.map((s) => ({ status: s.status, count: s._count._all })),
    byTarget: byTarget.map((s) => ({ target: s.targetType, count: s._count._all })),
    topReasons: byReason.map((s) => ({ reason: s.reason, count: s._count._all })),
    oldestOpen: oldest
      ? {
          id: oldest.id,
          reason: oldest.reason,
          createdAt: oldest.createdAt.toISOString(),
          ageHours: Math.round((Date.now() - oldest.createdAt.getTime()) / (60 * 60 * 1000))
        }
      : null,
    perDay: [...buckets.entries()].map(([day, count]) => ({ day, count })),
    findings,
    live: true
  };
}

/* ----------------------------------------------------------- performance */

export type StaffLoad = {
  userId: string;
  username: string;
  department: string;
  openTickets: number;
  resolved7d: number;
  averageRating: number | null;
  ratings: number;
  reportedToday: boolean;
  checkedInToday: boolean;
};

export type PerformanceAnalysis = {
  window: number;
  staff: StaffLoad[];
  totals: { openTickets: number; resolved7d: number; unassigned: number; reportedToday: number; checkedInToday: number };
  findings: string[];
};

export async function analysePerformance(days = 7): Promise<PerformanceAnalysis> {
  const since = new Date(Date.now() - days * DAY_MS);
  const today = cairoDateKey();

  const staffRows = await prisma.staffMember.findMany({
    where: { active: true },
    select: { userId: true, department: true, user: { select: { username: true } } }
  });

  const [openByAssignee, resolvedByAssignee, ratings, reports, attendance, unassigned] = await Promise.all([
    prisma.supportTicket.groupBy({
      by: ['assigneeId'],
      where: { status: { in: ['OPEN', 'PENDING_USER'] }, assigneeId: { not: null } },
      _count: { _all: true }
    }),
    prisma.supportTicket.groupBy({
      by: ['assigneeId'],
      where: { status: { in: ['RESOLVED', 'CLOSED'] }, updatedAt: { gte: since }, assigneeId: { not: null } },
      _count: { _all: true }
    }),
    prisma.staffRating.groupBy({ by: ['staffId'], _avg: { rating: true }, _count: { _all: true } }),
    prisma.staffReport.findMany({ where: { dateKey: today }, select: { authorId: true } }),
    prisma.staffAttendance.findMany({ where: { dateKey: today }, select: { userId: true } }),
    prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'PENDING_USER'] }, assigneeId: null } })
  ]);

  const reported = new Set(reports.map((r) => r.authorId));
  const checked = new Set(attendance.map((a) => a.userId));

  const staff: StaffLoad[] = staffRows.map((s) => {
    const open = openByAssignee.find((r) => r.assigneeId === s.userId)?._count._all ?? 0;
    const resolved = resolvedByAssignee.find((r) => r.assigneeId === s.userId)?._count._all ?? 0;
    const rating = ratings.find((r) => r.staffId === s.userId);
    return {
      userId: s.userId,
      username: s.user.username,
      department: s.department,
      openTickets: open,
      resolved7d: resolved,
      averageRating: rating?._avg.rating ?? null,
      ratings: rating?._count._all ?? 0,
      reportedToday: reported.has(s.userId),
      checkedInToday: checked.has(s.userId)
    };
  });

  const totals = {
    openTickets: staff.reduce((a, b) => a + b.openTickets, 0) + unassigned,
    resolved7d: staff.reduce((a, b) => a + b.resolved7d, 0),
    unassigned,
    reportedToday: staff.filter((s) => s.reportedToday).length,
    checkedInToday: staff.filter((s) => s.checkedInToday).length
  };

  const findings: string[] = [];
  if (staff.length === 0) findings.push('مفيش موظفين نشطين في النظام.');
  else {
    findings.push(`${staff.length} موظف نشط، ${totals.checkedInToday} سجّل حضور النهارده، و${totals.reportedToday} قدّم تقرير النهارده.`);
    if (unassigned > 0) findings.push(`${unassigned} تذكرة مفتوحة بدون مسؤول — دي أول حاجة تتوزع.`);
    const heavy = [...staff].sort((a, b) => b.openTickets - a.openTickets)[0];
    if (heavy && heavy.openTickets > 0) findings.push(`أكتر واحد محمّل: @${heavy.username} بـ ${heavy.openTickets} تذكرة مفتوحة.`);
    const lowRated = staff.filter((s) => s.averageRating !== null && s.averageRating < 3.5);
    if (lowRated.length) {
      findings.push(`تقييم أقل من 3.5: ${lowRated.map((s) => `@${s.username} (${s.averageRating?.toFixed(1)})`).join('، ')}.`);
    }
  }

  return { window: days, staff, totals, findings };
}

/* ------------------------------------------------------------- technical */

export type TechnicalFinding = {
  level: 'ok' | 'warn' | 'down';
  title: string;
  detail: string;
  /** What a human should do. The assistant cannot do it. */
  fix: string;
};

export type TechnicalAnalysis = {
  findings: TechnicalFinding[];
  providerErrors24h: number;
  telegramFailures24h: number;
  databaseReachable: boolean;
  aiConfigured: boolean;
  generatedAt: string;
};

export async function analyseTechnical(): Promise<TechnicalAnalysis> {
  const since = new Date(Date.now() - DAY_MS);
  const findings: TechnicalFinding[] = [];

  let databaseReachable = true;
  try {
    await prisma.user.count({ take: 1 });
  } catch {
    databaseReachable = false;
  }

  let providerErrors = 0;
  try {
    providerErrors = await prisma.providerLog.count({ where: { level: { in: ['error', 'warn'] }, createdAt: { gte: since } } });
  } catch {
    /* provider log table unavailable */
  }

  let telegramFailures = 0;
  try {
    telegramFailures = await prisma.telegramSendLog.count({ where: { ok: false, createdAt: { gte: since } } });
  } catch {
    /* same */
  }

  const cfg = await loadAiConfig();
  const aiConfigured = Boolean(cfg.key);

  findings.push(
    databaseReachable
      ? { level: 'ok', title: 'قاعدة البيانات', detail: 'استعلام بسيط نجح.', fix: 'مفيش إجراء مطلوب.' }
      : {
          level: 'down',
          title: 'قاعدة البيانات',
          detail: 'استعلام بسيط فشل — أي شاشة بتقرأ بيانات ممكن تفشل.',
          fix: 'راجع DATABASE_URL وحالة مزوّد قاعدة البيانات من /admin/health، وبعدها شغّل نسخة احتياطية.'
        }
  );

  findings.push(
    providerErrors === 0
      ? { level: 'ok', title: 'مزودو الخدمة', detail: 'مفيش أخطاء مسجّلة في آخر 24 ساعة.', fix: 'مفيش إجراء مطلوب.' }
      : {
          level: providerErrors >= 20 ? 'down' : 'warn',
          title: 'مزودو الخدمة',
          detail: `${providerErrors} خطأ/تحذير في آخر 24 ساعة.`,
          fix: 'افتح /admin/health و/providers وشوف المزود المتكرر، وحدد هل المشكلة مفتاح ولا شبكة.'
        }
  );

  findings.push(
    telegramFailures === 0
      ? { level: 'ok', title: 'إشعارات تيليجرام', detail: 'مفيش إرسال فاشل في آخر 24 ساعة.', fix: 'مفيش إجراء مطلوب.' }
      : {
          level: 'warn',
          title: 'إشعارات تيليجرام',
          detail: `${telegramFailures} إرسال فاشل في آخر 24 ساعة.`,
          fix: 'راجع توكن البوت وصلاحية المحادثة، وشوف السجل في /admin/health.'
        }
  );

  findings.push(
    aiConfigured
      ? { level: 'ok', title: 'مزوّد الذكاء الاصطناعي', detail: `مُعد: ${cfg.label} (${cfg.model}) من ${cfg.source === 'database' ? 'قاعدة البيانات' : 'متغيرات البيئة'}.`, fix: 'مفيش إجراء مطلوب.' }
      : {
          level: 'warn',
          title: 'مزوّد الذكاء الاصطناعي',
          detail: 'مفيش مفتاح مُعد — المساعد بيشتغل من قاعدة المعرفة بس، والترجمة متوقفة.',
          fix: 'ضيف المفتاح من /admin/ai. لحد ما يتضاف، كل إجابة هتتعلّم إنها بدون نموذج.'
        }
  );

  return {
    findings,
    providerErrors24h: providerErrors,
    telegramFailures24h: telegramFailures,
    databaseReachable,
    aiConfigured,
    generatedAt: new Date().toISOString()
  };
}

/* --------------------------------------------------------- task planning */

export type TaskPlanSuggestion = {
  department: string;
  openTickets: number;
  suggestedOwner: string | null;
  ownerOpenLoad: number;
  reason: string;
};

export type TaskPlan = {
  unassigned: number;
  byDepartment: { department: string; count: number }[];
  suggestions: TaskPlanSuggestion[];
  note: string;
};

/** Suggests who should pick up the unassigned queue. Suggests: never assigns. */
export async function planTasks(): Promise<TaskPlan> {
  const [byDepartment, staff] = await Promise.all([
    prisma.supportTicket.groupBy({
      by: ['department'],
      where: { status: { in: ['OPEN', 'PENDING_USER'] }, assigneeId: null },
      _count: { _all: true }
    }),
    prisma.staffMember.findMany({
      where: { active: true },
      select: { userId: true, department: true, user: { select: { username: true } } }
    })
  ]);

  const load = await prisma.supportTicket.groupBy({
    by: ['assigneeId'],
    where: { status: { in: ['OPEN', 'PENDING_USER'] }, assigneeId: { not: null } },
    _count: { _all: true }
  });

  const suggestions: TaskPlanSuggestion[] = byDepartment.map((row) => {
    const department = row.department ?? 'general';
    const candidates = staff.filter((s) => s.department === department);
    const scored = candidates
      .map((c) => ({
        username: c.user.username,
        open: load.find((l) => l.assigneeId === c.userId)?._count._all ?? 0
      }))
      .sort((a, b) => a.open - b.open);

    const best = scored[0];
    return {
      department,
      openTickets: row._count._all,
      suggestedOwner: best ? best.username : null,
      ownerOpenLoad: best ? best.open : 0,
      reason: best
        ? `أقل حمل في القسم (${best.open} تذكرة مفتوحة).`
        : 'مفيش موظف نشط في القسم ده — لازم تحويله لقسم تاني أو تعيين موظف.'
    };
  });

  return {
    unassigned: byDepartment.reduce((a, b) => a + b._count._all, 0),
    byDepartment: byDepartment.map((d) => ({ department: d.department ?? 'general', count: d._count._all })),
    suggestions,
    note: 'دي اقتراحات توزيع بس. المساعد مش بيعيّن حد؛ التعيين بيتم من صفحة التذاكر أو بطلب موافقة.'
  };
}

/* ------------------------------------------------- model-written narration */

/**
 * Ask the configured model to write the executive paragraph over a set of
 * numbers that were already computed. The numbers are the input, never the
 * model's own arithmetic.
 */
export async function narrate(prompt: string, data: unknown): Promise<{ text: string | null; model: string }> {
  const cfg = await loadAiConfig();
  if (!cfg.key) return { text: null, model: '' };
  const completion = await completeChat({
    system: [
      'انت تكتب فقرة تحليلية قصيرة لمدير منصة FORTRESS.',
      'استخدم الأرقام الموجودة في البيانات فقط. ممنوع تخترع رقم أو تحسب نسبة مش محسوبة.',
      '3 إلى 5 أسطر، عربي مصري مهني، واذكر أهم خطر وأهم خطوة تالية.',
      'ممنوع تقول إنك نفّذت أي إجراء.'
    ].join('\n'),
    question: `${prompt}\n\nالبيانات:\n${JSON.stringify(data).slice(0, 6000)}`,
    temperature: 0.2,
    maxTokens: 400
  });
  return { text: completion?.text ?? null, model: completion?.model ?? '' };
}

/** Store an analysis so management can look back at what was concluded. */
export async function recordAnalysis(args: {
  kind: 'REPORT_ANALYSIS' | 'PERFORMANCE_ANALYSIS' | 'TECHNICAL_ANALYSIS' | 'TASK_PLAN' | 'COMPLAINT_CLASSIFICATION';
  title: string;
  subjectId?: string | null;
  payload: unknown;
  model?: string | null;
  createdBy?: string | null;
}) {
  return prisma.oracleAnalysis.create({
    data: {
      kind: args.kind,
      subjectType: args.kind === 'COMPLAINT_CLASSIFICATION' ? 'OracleConversation' : 'Platform',
      subjectId: args.subjectId ?? null,
      title: args.title.slice(0, 160),
      payload: args.payload as never,
      model: args.model ?? null,
      createdBy: args.createdBy ?? null
    },
    select: { id: true, kind: true, title: true, createdAt: true }
  });
}

/** Classify every message in a conversation and return the dominant complaint. */
export function classifyTurns(turns: OracleTurn[]): {
  category: ComplaintCategory;
  label: string;
  severity: 'low' | 'medium' | 'high';
  confidence: number;
  samples: { text: string; category: ComplaintCategory }[];
} {
  const userTurns = turns.filter((t) => t.role === 'USER');
  const samples = userTurns.map((t) => {
    const c = classifyComplaint(t.content);
    return { text: t.content.slice(0, 120), category: c.category };
  });

  const counts = new Map<ComplaintCategory, number>();
  for (const s of samples) counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  const category = top ? top[0] : 'other';
  const meta = COMPLAINT_CATEGORIES.find((c) => c.key === category);
  const worst = userTurns.map((t) => classifyComplaint(t.content)).sort((a, b) => sevRank(b.severity) - sevRank(a.severity))[0];

  return {
    category,
    label: meta?.ar ?? 'غير مصنّف',
    severity: worst?.severity ?? 'low',
    confidence: userTurns.length ? Math.min(1, (top?.[1] ?? 0) / userTurns.length) : 0,
    samples
  };
}

function sevRank(s: 'low' | 'medium' | 'high'): number {
  return s === 'high' ? 2 : s === 'medium' ? 1 : 0;
}
