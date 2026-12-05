/**
 * COMMAND CENTER data collectors.
 *
 * One collector per screen. Every number here comes from a query against the
 * live database. Where a screen would need data the platform does not record
 * (CPU from the host, GPS positions, per-route request counts), the collector
 * says so in `unavailable` instead of inventing a figure.
 *
 * Nothing in this file writes to the database.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';
import { ONLINE_WINDOW_MS } from '@/lib/presence';
import { cairoClock, isInShift, isOnlineAt, shiftSummaryAr } from '@/lib/shift';
import { loadAiConfig } from '@/lib/aiConfig';
import { getSettings } from '@/lib/settings';
import { isPayoutsEnabled } from '@/lib/earnings';
import { storageConfigured } from '@/lib/storage';
import { emailConfigured } from '@/lib/email';
import { deriveAlerts, alertCounts } from './alerts';
import { bucketLabel, cairoDayStart, type Bucket, type Range } from './range';
import { ago, blankPayload, cairoTime, money, n, pct, type Row, type ScreenPayload } from './types';
import { screenByKey, type CommandScreenKey } from './screens';

export type CollectorContext = {
  range: Range;
  now: Date;
  permissions: string[];
  isRoot: boolean;
  /**
   * Hard ceiling for one screen's aggregation. A query that stalls must surface
   * as a clear timeout on the screen instead of hanging the request until the
   * platform kills the function.
   */
  timeoutMs?: number;
};

/** Default ceiling: comfortably under a serverless function's budget. */
export const COLLECT_TIMEOUT_MS = 12_000;

export type Collector = (ctx: CollectorContext) => Promise<ScreenPayload>;

const MINUTE = 60_000;

/* ------------------------------------------------------------------ helpers */

/** Round-trip time of a trivial query, or -1 when the database is unreachable. */
async function dbLatency(): Promise<number> {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Date.now() - started;
  } catch {
    return -1;
  }
}

/** Tables the series helper is allowed to read. Keeps raw SQL injection-free. */
const SERIES_TABLES = [
  'User',
  'ViewEvent',
  'PointsLedger',
  'SupportTicket',
  'CasinoBet',
  'AdEvent',
  'Video',
  'LoginEvent',
  'Payout',
  'Report'
] as const;
type SeriesTable = (typeof SERIES_TABLES)[number];

function tableRef(table: SeriesTable): Prisma.Sql {
  if (!SERIES_TABLES.includes(table)) throw new Error(`series table not allowed: ${table}`);
  return Prisma.raw(`"${table}"`);
}

/**
 * Bucketed counts over `createdAt`, in Cairo local time.
 * `value` defaults to count(*) but can be a sum, e.g. SUM("revenueCents").
 */
async function series(
  table: SeriesTable,
  from: Date,
  bucket: Bucket,
  opts: { value?: Prisma.Sql; filter?: Prisma.Sql } = {}
): Promise<{ x: string; y: number }[]> {
  const value = opts.value ?? Prisma.sql`count(*)`;
  const filter = opts.filter ? Prisma.sql`AND ${opts.filter}` : Prisma.empty;
  const rows = await prisma.$queryRaw<{ x: string; y: number | bigint }[]>(Prisma.sql`
    SELECT to_char(date_trunc(${bucket}::text, "createdAt" AT TIME ZONE 'Africa/Cairo'), 'YYYY-MM-DD HH24:MI') AS x,
           ${value}::bigint AS y
    FROM ${tableRef(table)}
    WHERE "createdAt" >= ${from} ${filter}
    GROUP BY 1
    ORDER BY 1 ASC
  `);
  return rows.map((r) => ({ x: String(r.x), y: Number(r.y) }));
}

/** Sum helper for Prisma aggregate results that may be null. */
const sum = (value: number | null | undefined): number => value ?? 0;

function statusRows(rows: { key: string; count: number; cents?: number }[]): Row[] {
  return rows.map((r) => ({ status: r.key, count: r.count, amount: r.cents === undefined ? null : money(r.cents) }));
}

/* ---------------------------------------------------------------- collectors */

async function overview(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const dayStart = cairoDayStart(now);
  const onlineSince = new Date(now.getTime() - ONLINE_WINDOW_MS);

  const [
    online,
    totalUsers,
    signupsToday,
    pointsToday,
    earningsPending,
    payouts,
    openTickets,
    openReports,
    drafts,
    betsToday,
    adRevenue,
    feed,
    signupSeries,
    viewSeries,
    pointsSeries
  ] = await Promise.all([
    prisma.user.count({ where: { status: 'ACTIVE', lastActiveAt: { gte: onlineSince } } }),
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: dayStart } } }),
    prisma.pointsLedger.aggregate({ _sum: { amount: true }, where: { createdAt: { gte: dayStart }, amount: { gt: 0 } } }),
    prisma.earningsLedger.aggregate({ _sum: { amountCents: true }, where: { status: 'PENDING' } }),
    prisma.payout.aggregate({
      _count: { _all: true },
      _sum: { amountCents: true },
      where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } }
    }),
    prisma.supportTicket.count({ where: { status: 'OPEN' } }),
    prisma.report.count({ where: { status: 'OPEN' } }),
    prisma.video.count({ where: { status: 'DRAFT' } }),
    prisma.casinoBet.aggregate({ _sum: { betPoints: true, payoutPoints: true }, _count: { _all: true }, where: { createdAt: { gte: dayStart } } }),
    prisma.adEvent.aggregate({ _sum: { revenueCents: true }, where: { createdAt: { gte: dayStart } } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 14, include: { actor: { select: { username: true } } } }),
    series('User', range.from, range.bucket),
    series('ViewEvent', range.from, range.bucket, { filter: Prisma.sql`"qualified" = true` }),
    series('PointsLedger', range.from, range.bucket, { value: Prisma.sql`SUM("amount")`, filter: Prisma.sql`"amount" > 0` })
  ]);

  const p = blankPayload('overview', range.key, now);
  // Money tiles are omitted, not zeroed, for a staffer without the financial
  // permission: a zero would read as "nothing pending", which is a different
  // and wrong claim. Earnings and payouts each have their own owner.
  const perms = new Set(ctx.permissions);
  const canEarnings = ctx.isRoot || perms.has('earnings.read');
  const canPayouts = ctx.isRoot || perms.has('payouts.review');
  p.kpis = [
    { label: 'متصل الآن', value: n(online), tone: 'jade', hint: 'آخر نشاط خلال دقيقتين' },
    { label: 'تسجيلات اليوم', value: n(signupsToday), hint: `من ${cairoTime(dayStart)}` },
    { label: 'إجمالي المستخدمين', value: n(totalUsers) },
    { label: 'نقاط صادرة اليوم', value: n(sum(pointsToday._sum.amount)), tone: 'gold' },
    ...(canEarnings ? [{ label: 'أرباح معلّقة', value: money(sum(earningsPending._sum.amountCents)), tone: 'amber' as const }] : []),
    ...(canPayouts
      ? [{
          label: 'طلبات سحب تنتظر',
          value: n(payouts._count._all),
          tone: (payouts._count._all > 0 ? 'ruby' : 'muted') as 'ruby' | 'muted',
          hint: money(sum(payouts._sum.amountCents), 'EGP')
        }]
      : []),
    { label: 'تذاكر مفتوحة', value: n(openTickets) },
    { label: 'بلاغات مفتوحة', value: n(openReports) },
    { label: 'فيديوهات للمراجعة', value: n(drafts) },
    { label: 'رهانات اليوم', value: n(betsToday._count._all), hint: `${n(sum(betsToday._sum.betPoints))} نقطة` },
    ...(canEarnings ? [{ label: 'إيراد إعلانات اليوم', value: money(sum(adRevenue._sum.revenueCents)) }] : []),
    { label: 'نافذة القياس', value: range.label }
  ];
  p.series = [
    { title: 'تسجيلات جديدة', points: signupSeries },
    { title: 'مشاهدات مؤهلة', points: viewSeries },
    { title: 'نقاط صادرة', points: pointsSeries }
  ];
  p.tables = [
    {
      title: 'آخر الأحداث',
      columns: [
        { key: 'time', label: 'الوقت' },
        { key: 'action', label: 'الإجراء' },
        { key: 'actor', label: 'المنفّذ' },
        { key: 'target', label: 'الهدف' }
      ],
      rows: feed.map((f) => ({
        time: cairoTime(f.createdAt),
        action: f.action,
        actor: f.actor?.username ?? 'النظام',
        target: f.targetType ? `${f.targetType}:${(f.targetId ?? '').slice(0, 10)}` : '—'
      })),
      empty: 'لا توجد أحداث مسجّلة بعد.'
    }
  ];
  p.notes.push('كل الأرقام محسوبة من قاعدة البيانات وقت التحميل. مفيش أرقام تجريبية ولا تقديرات.');
  return p;
}

async function map(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const loginRows = await prisma.$queryRaw<{ country: string; logins: number | bigint; users: number | bigint }[]>(Prisma.sql`
    SELECT country, count(*)::bigint AS logins, count(DISTINCT "userId")::bigint AS users
    FROM "LoginEvent"
    WHERE "createdAt" >= ${range.from} AND country IS NOT NULL AND country <> ''
    GROUP BY country
    ORDER BY logins DESC
    LIMIT 40
  `);
  const declared = await prisma.profile.groupBy({ by: ['country'], _count: { _all: true }, where: { country: { not: null } } });
  const declaredMap = new Map(declared.filter((d) => d.country).map((d) => [String(d.country), d._count._all]));

  const p = blankPayload('map', range.key, now);
  const totalLogins = loginRows.reduce((acc, r) => acc + Number(r.logins), 0);
  p.kpis = [
    { label: 'دول ظهرت في الدخول', value: n(loginRows.length) },
    { label: 'عمليات دخول في النافذة', value: n(totalLogins) },
    { label: 'أكبر دولة', value: loginRows[0]?.country ?? '—', hint: loginRows[0] ? `${n(Number(loginRows[0].logins))} دخول` : undefined }
  ];
  p.tables = [
    {
      title: 'النشاط حسب الدولة (من سجلات الدخول)',
      columns: [
        { key: 'country', label: 'الدولة' },
        { key: 'logins', label: 'عمليات دخول', align: 'end' },
        { key: 'users', label: 'مستخدمون', align: 'end' },
        { key: 'declared', label: 'حسابات معلنة من نفس الدولة', align: 'end' },
        { key: 'share', label: 'النسبة', align: 'end' }
      ],
      rows: loginRows.map((r) => ({
        country: r.country,
        logins: n(Number(r.logins)),
        users: n(Number(r.users)),
        declared: n(declaredMap.get(r.country) ?? 0),
        share: totalLogins ? pct(Number(r.logins) / totalLogins) : '—'
      })),
      empty: 'مفيش سجلات دخول في النافذة دي.',
      note: 'البلد بييجي من ترويسة Vercel عند كل دخول، مش من GPS.'
    }
  ];
  p.series = [{ title: 'الدخول حسب الدولة', points: loginRows.slice(0, 10).map((r) => ({ x: r.country, y: Number(r.logins) })) }];
  p.unavailable.push({
    what: 'خريطة جغرافية بنقاط على الخريطة',
    why: 'المنصة مش بتسجّل إحداثيات GPS للمستخدمين. اللي متسجّل هو بلد الاتصال من ترويسة الشبكة، فالشاشة بتعرض تجميع بالدولة مش نقاط على خريطة.'
  });
  return p;
}

async function liveUsers(ctx: CollectorContext): Promise<ScreenPayload> {
  const { now } = ctx;
  const onlineSince = new Date(now.getTime() - ONLINE_WINDOW_MS);
  const [online, staffOnline, newLastHour, sessions, rows] = await Promise.all([
    prisma.user.count({ where: { status: 'ACTIVE', lastActiveAt: { gte: onlineSince } } }),
    prisma.user.count({ where: { status: 'ACTIVE', role: { in: ['STAFF', 'ROOT_ADMIN'] }, lastActiveAt: { gte: onlineSince } } }),
    prisma.user.count({ where: { createdAt: { gte: new Date(now.getTime() - 3600_000) } } }),
    prisma.loginSession.count({ where: { revokedAt: null, lastSeenAt: { gte: new Date(now.getTime() - 15 * MINUTE) } } }),
    prisma.user.findMany({
      where: { lastActiveAt: { gte: onlineSince } },
      orderBy: { lastActiveAt: 'desc' },
      take: 60,
      select: {
        id: true,
        username: true,
        role: true,
        status: true,
        lastActiveAt: true,
        createdAt: true,
        profile: { select: { country: true, displayName: true } }
      }
    })
  ]);

  const p = blankPayload('live-users', '1h', now);
  p.kpis = [
    { label: 'متصل الآن', value: n(online), tone: 'jade' },
    { label: 'منهم موظفون', value: n(staffOnline) },
    { label: 'حسابات جديدة آخر ساعة', value: n(newLastHour) },
    { label: 'جلسات نشطة (15 دقيقة)', value: n(sessions) }
  ];
  p.tables = [
    {
      title: 'المتصلون الآن',
      columns: [
        { key: 'username', label: 'المستخدم' },
        { key: 'role', label: 'الدور' },
        { key: 'country', label: 'الدولة' },
        { key: 'last', label: 'آخر نبضة' },
        { key: 'joined', label: 'تاريخ التسجيل' }
      ],
      rows: rows.map((u) => ({
        username: u.username,
        role: u.role,
        country: u.profile?.country ?? '—',
        last: ago(u.lastActiveAt, now),
        joined: cairoTime(u.createdAt)
      })),
      empty: 'مفيش حد متصل في اللحظة دي.',
      note: 'الحضور بيتحدّث من نبضة التطبيق كل دقيقة تقريبًا.'
    }
  ];
  return p;
}

async function staff(ctx: CollectorContext): Promise<ScreenPayload> {
  const { now } = ctx;
  const [members, shifts, attendance, ticketCounts] = await Promise.all([
    prisma.staffMember.findMany({
      take: 200,
      include: { user: { select: { id: true, username: true, lastActiveAt: true, status: true, totpEnabled: true, role: true } } }
    }),
    prisma.staffShift.findMany(),
    prisma.staffAttendance.findMany({ where: { dateKey: cairoDateKey(now) } }),
    prisma.supportTicket.groupBy({ by: ['assigneeId'], _count: { _all: true }, where: { status: 'OPEN' } })
  ]);

  const shiftByUser = new Map(shifts.map((s) => [s.userId, s]));
  const attendedToday = new Set(attendance.map((a) => a.userId));
  const ticketsByUser = new Map(ticketCounts.filter((t) => t.assigneeId).map((t) => [String(t.assigneeId), t._count._all]));

  const rows = members
    .map((m) => {
      const shift = shiftByUser.get(m.userId) ?? null;
      const online = isOnlineAt(m.user.lastActiveAt, now);
      const inShift = isInShift(shift ? { days: shift.days, startMin: shift.startMin, endMin: shift.endMin, active: shift.active } : null, now);
      return {
        username: m.user.username,
        department: m.department,
        title: m.title,
        online: online ? 'متصل' : 'غير متصل',
        shift: shift ? shiftSummaryAr({ days: shift.days, startMin: shift.startMin, endMin: shift.endMin, active: shift.active }) : 'بدون جدول',
        inShift: shift?.active ? (inShift ? 'داخل الوردية' : 'خارج الوردية') : 'غير مقيّد',
        attendance: attendedToday.has(m.userId) ? 'حاضر' : 'لم يسجّل',
        tickets: n(ticketsByUser.get(m.userId) ?? 0),
        totp: m.user.totpEnabled ? 'مفعّل' : 'ناقص',
        active: m.active ? 'نشط' : 'موقوف'
      };
    })
    .sort((a, b) => (a.online === b.online ? a.username.localeCompare(b.username) : a.online === 'متصل' ? -1 : 1));

  const p = blankPayload('staff', '24h', now);
  const onlineCount = members.filter((m) => isOnlineAt(m.user.lastActiveAt, now)).length;
  const onShift = members.filter((m) => {
    const s = shiftByUser.get(m.userId);
    return s?.active ? isInShift({ days: s.days, startMin: s.startMin, endMin: s.endMin, active: s.active }, now) : false;
  }).length;
  p.kpis = [
    { label: 'إجمالي الموظفين', value: n(members.length) },
    { label: 'متصل الآن', value: n(onlineCount), tone: 'jade' },
    { label: 'داخل ورديته', value: n(onShift) },
    { label: 'حضروا اليوم', value: n(attendedToday.size) },
    { label: 'بدون 2FA', value: n(members.filter((m) => !m.user.totpEnabled).length), tone: 'ruby' }
  ];
  p.tables = [
    {
      title: 'الموظفون والورديات',
      columns: [
        { key: 'username', label: 'الموظف' },
        { key: 'department', label: 'القسم' },
        { key: 'online', label: 'الحضور' },
        { key: 'shift', label: 'الوردية' },
        { key: 'inShift', label: 'داخل/خارج' },
        { key: 'attendance', label: 'حضور اليوم' },
        { key: 'tickets', label: 'تذاكر مفتوحة', align: 'end' },
        { key: 'totp', label: '2FA' }
      ],
      rows,
      empty: 'مفيش موظفين مسجّلين.',
      note: 'الوردية بتوقيت القاهرة، والتذاكر المفتوحة محسوبة على المسؤول عنها.'
    }
  ];
  return p;
}

function cairoDateKey(at: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

async function financial(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const dayStart = cairoDayStart(now);
  const [byReason, wallets, earnings, payouts, balances, adRevenue, betFlow] = await Promise.all([
    prisma.pointsLedger.groupBy({ by: ['reason'], _sum: { amount: true }, _count: { _all: true }, where: { createdAt: { gte: range.from } } }),
    prisma.walletAccount.groupBy({ by: ['kind'], _sum: { balance: true }, _count: { _all: true } }),
    prisma.earningsLedger.groupBy({ by: ['status'], _sum: { amountCents: true }, _count: { _all: true } }),
    prisma.payout.groupBy({ by: ['status'], _sum: { amountCents: true }, _count: { _all: true } }),
    prisma.user.aggregate({ _sum: { pointsBalance: true } }),
    prisma.adEvent.aggregate({ _sum: { revenueCents: true }, where: { createdAt: { gte: dayStart } } }),
    prisma.casinoBet.aggregate({ _sum: { betPoints: true, payoutPoints: true }, where: { createdAt: { gte: range.from } } })
  ]);

  const issued = byReason.filter((r) => (r._sum.amount ?? 0) > 0).reduce((a, r) => a + sum(r._sum.amount), 0);
  const spent = byReason.filter((r) => (r._sum.amount ?? 0) < 0).reduce((a, r) => a + sum(r._sum.amount), 0);

  const p = blankPayload('financial', range.key, now);
  p.kpis = [
    { label: 'نقاط صادرة', value: n(issued), tone: 'gold', hint: range.label },
    { label: 'نقاط مصروفة', value: n(Math.abs(spent)), hint: range.label },
    { label: 'صافي النقاط', value: n(issued + spent) },
    { label: 'أرصدة المستخدمين', value: n(sum(balances._sum.pointsBalance)), hint: 'نقاط' },
    { label: 'النقاط الترفيهية (رهانات النافذة)', value: n(sum(betFlow._sum.betPoints)), hint: 'منفصلة عن نقاط السحب' },
    { label: 'إيراد إعلانات اليوم', value: money(sum(adRevenue._sum.revenueCents)) }
  ];
  p.tables = [
    {
      title: 'النقاط حسب السبب',
      columns: [
        { key: 'reason', label: 'السبب' },
        { key: 'count', label: 'عدد الحركات', align: 'end' },
        { key: 'amount', label: 'الصافي', align: 'end' }
      ],
      rows: byReason.map((r) => ({ reason: r.reason, count: n(r._count._all), amount: n(sum(r._sum.amount)) })),
      empty: 'مفيش حركات نقاط في النافذة دي.'
    },
    {
      title: 'أرباح المبدعين',
      columns: [
        { key: 'status', label: 'الحالة' },
        { key: 'count', label: 'العدد', align: 'end' },
        { key: 'amount', label: 'القيمة', align: 'end' }
      ],
      rows: earnings.map((e) => ({ status: e.status, count: n(e._count._all), amount: money(sum(e._sum.amountCents)) })),
      empty: 'مفيش قيود أرباح.'
    },
    {
      title: 'المحافظ',
      columns: [
        { key: 'kind', label: 'المحفظة' },
        { key: 'accounts', label: 'عدد المحافظ', align: 'end' },
        { key: 'balance', label: 'إجمالي الرصيد', align: 'end' }
      ],
      rows: wallets.map((w) => ({ kind: w.kind, accounts: n(w._count._all), balance: n(sum(w._sum.balance)) })),
      empty: 'مفيش محافظ.'
    },
    {
      title: 'طلبات السحب',
      columns: [
        { key: 'status', label: 'الحالة' },
        { key: 'count', label: 'العدد', align: 'end' },
        { key: 'amount', label: 'القيمة', align: 'end' }
      ],
      rows: statusRows(payouts.map((r) => ({ key: r.status, count: r._count._all, cents: sum(r._sum.amountCents) }))),
      empty: 'مفيش طلبات سحب.'
    }
  ];
  p.notes.push(
    `حركة الرهانات في النافذة: ${n(sum(betFlow._sum.betPoints))} نقطة دخلت و${n(sum(betFlow._sum.payoutPoints))} نقطة خرجت.`
  );
  p.notes.push('الشاشة قراءة فقط: مفيش أي تعديل على الأرصدة أو الأرباح من هنا.');
  return p;
}

async function withdrawals(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const [byStatus, recent, oldest, settings] = await Promise.all([
    prisma.payout.groupBy({ by: ['status'], _sum: { amountCents: true }, _count: { _all: true } }),
    prisma.payout.findMany({
      orderBy: { requestedAt: 'desc' },
      take: 15,
      include: { user: { select: { username: true } } }
    }),
    prisma.payout.findFirst({ where: { status: 'REQUESTED' }, orderBy: { requestedAt: 'asc' }, include: { user: { select: { username: true } } } }),
    getSettings()
  ]);

  const waiting = byStatus.filter((s) => ['REQUESTED', 'APPROVED', 'PROCESSING'].includes(s.status));
  const waitingCount = waiting.reduce((a, s) => a + s._count._all, 0);
  const waitingCents = waiting.reduce((a, s) => a + sum(s._sum.amountCents), 0);
  const paid = byStatus.find((s) => s.status === 'PAID');

  const p = blankPayload('withdrawals', range.key, now);
  p.kpis = [
    { label: 'طلبات مفتوحة', value: n(waitingCount), tone: waitingCount ? 'ruby' : 'jade' },
    { label: 'قيمة الطلبات المفتوحة', value: money(waitingCents, 'EGP') },
    { label: 'أقدم طلب', value: oldest ? ago(oldest.requestedAt, now) : '—', hint: oldest ? oldest.user?.username ?? oldest.userId : undefined },
    { label: 'مدفوع تاريخيًا', value: money(sum(paid?._sum.amountCents), 'EGP') },
    { label: 'حالة السحب', value: settings.payoutsEnabled && isPayoutsEnabled() ? 'مفعّل' : 'معطّل', tone: settings.payoutsEnabled && isPayoutsEnabled() ? 'jade' : 'amber' },
    { label: 'الحد الأدنى', value: money(settings.minPayoutCents, 'EGP') }
  ];
  p.tables = [
    {
      title: 'أحدث الطلبات',
      columns: [
        { key: 'user', label: 'المستخدم' },
        { key: 'amount', label: 'القيمة', align: 'end' },
        { key: 'status', label: 'الحالة' },
        { key: 'method', label: 'الوسيلة' },
        { key: 'requested', label: 'تاريخ الطلب' },
        { key: 'age', label: 'العمر' }
      ],
      rows: recent.map((r) => ({
        user: r.user?.username ?? r.userId,
        amount: money(r.amountCents, r.currency),
        status: r.status,
        method: r.method ?? '—',
        requested: cairoTime(r.requestedAt),
        age: ago(r.requestedAt, now)
      })),
      empty: 'مفيش طلبات سحب.'
    },
    {
      title: 'التوزيع بالحالة',
      columns: [
        { key: 'status', label: 'الحالة' },
        { key: 'count', label: 'العدد', align: 'end' },
        { key: 'amount', label: 'القيمة', align: 'end' }
      ],
      rows: statusRows(byStatus.map((s) => ({ key: s.status, count: s._count._all, cents: sum(s._sum.amountCents) }))),
      empty: 'مفيش بيانات.'
    }
  ];
  p.notes.push('السحب يدوي بالكامل: الشاشة بتراقب ومش بتنفّذ أي تحويل.');
  return p;
}

async function games(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const dayStart = cairoDayStart(now);
  const [sessionsToday, activeSessions, bets, byGame, catalog] = await Promise.all([
    prisma.gameSession.count({ where: { startedAt: { gte: dayStart } } }),
    prisma.gameSession.count({ where: { status: 'STARTED', expiresAt: { gt: now } } }),
    prisma.casinoBet.aggregate({ _sum: { betPoints: true, payoutPoints: true }, _count: { _all: true }, where: { createdAt: { gte: range.from } } }),
    prisma.casinoBet.groupBy({
      by: ['game'],
      _sum: { betPoints: true, payoutPoints: true },
      _count: { _all: true },
      where: { createdAt: { gte: range.from } }
    }),
    prisma.game.count()
  ]);

  const betPoints = sum(bets._sum.betPoints);
  const payoutPoints = sum(bets._sum.payoutPoints);
  const p = blankPayload('games', range.key, now);
  p.kpis = [
    { label: 'جولات بدأت اليوم', value: n(sessionsToday) },
    { label: 'جولات جارية الآن', value: n(activeSessions) },
    { label: 'رهانات في النافذة', value: n(bets._count._all) },
    { label: 'نقاط دخلت', value: n(betPoints), tone: 'gold' },
    { label: 'نقاط خرجت', value: n(payoutPoints), tone: 'amber' },
    { label: 'هامش المنصة', value: betPoints ? pct((betPoints - payoutPoints) / betPoints) : '—' },
    { label: 'ألعاب في الكتالوج', value: n(catalog) }
  ];
  p.series = [
    { title: 'رهانات (نقاط)', points: await series('CasinoBet', range.from, range.bucket, { value: Prisma.sql`SUM("betPoints")` }) },
    { title: 'دفعات (نقاط)', points: await series('CasinoBet', range.from, range.bucket, { value: Prisma.sql`SUM("payoutPoints")` }) }
  ];
  p.tables = [
    {
      title: 'الرهانات حسب اللعبة',
      columns: [
        { key: 'game', label: 'اللعبة' },
        { key: 'bets', label: 'عدد الرهانات', align: 'end' },
        { key: 'in', label: 'نقاط دخلت', align: 'end' },
        { key: 'out', label: 'نقاط خرجت', align: 'end' },
        { key: 'rtp', label: 'نسبة الدفع', align: 'end' }
      ],
      rows: byGame
        .slice()
        .sort((a, b) => b._count._all - a._count._all)
        .map((g) => {
          const inPts = sum(g._sum.betPoints);
          const outPts = sum(g._sum.payoutPoints);
          return {
            game: g.game,
            bets: n(g._count._all),
            in: n(inPts),
            out: n(outPts),
            rtp: inPts ? pct(outPts / inPts) : '—'
          };
        }),
      empty: 'مفيش رهانات في النافذة دي.'
    }
  ];
  p.notes.push('نسبة الدفع محسوبة من الرهانات والدفعات المسجّلة، مش من إعدادات نظرية.');
  return p;
}

async function video(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const dayStart = cairoDayStart(now);
  const [byStatus, uploadsToday, views, qualified, top] = await Promise.all([
    prisma.video.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.video.count({ where: { createdAt: { gte: dayStart } } }),
    prisma.viewEvent.count({ where: { createdAt: { gte: range.from } } }),
    prisma.viewEvent.count({ where: { createdAt: { gte: range.from }, qualified: true } }),
    prisma.viewEvent.groupBy({ by: ['videoId'], _count: { _all: true }, where: { createdAt: { gte: range.from }, qualified: true }, orderBy: { _count: { videoId: 'desc' } }, take: 8 })
  ]);
  const titles = top.length
    ? await prisma.video.findMany({ where: { id: { in: top.map((t) => t.videoId) } }, select: { id: true, title: true, caption: true } })
    : [];
  const titleMap = new Map(titles.map((t) => [t.id, t.title || t.caption.slice(0, 40)]));

  const p = blankPayload('video', range.key, now);
  p.kpis = [
    { label: 'رفع اليوم', value: n(uploadsToday) },
    { label: 'في انتظار المراجعة', value: n(byStatus.find((s) => s.status === 'DRAFT')?._count._all ?? 0), tone: 'amber' },
    { label: 'مشاهدات في النافذة', value: n(views) },
    { label: 'مؤهلة', value: n(qualified), tone: 'jade' },
    { label: 'نسبة التأهيل', value: views ? pct(qualified / views) : '—' }
  ];
  p.series = [
    { title: 'مشاهدات', points: await series('ViewEvent', range.from, range.bucket) },
    { title: 'مشاهدات مؤهلة', points: await series('ViewEvent', range.from, range.bucket, { filter: Prisma.sql`"qualified" = true` }) }
  ];
  p.tables = [
    {
      title: 'الفيديوهات حسب الحالة',
      columns: [
        { key: 'status', label: 'الحالة' },
        { key: 'count', label: 'العدد', align: 'end' }
      ],
      rows: byStatus.map((s) => ({ status: s.status, count: n(s._count._all) })),
      empty: 'مفيش فيديوهات.'
    },
    {
      title: 'أعلى فيديوهات بالمشاهدات المؤهلة',
      columns: [
        { key: 'video', label: 'الفيديو' },
        { key: 'views', label: 'مشاهدات مؤهلة', align: 'end' }
      ],
      rows: top.map((t) => ({ video: titleMap.get(t.videoId) ?? t.videoId.slice(0, 10), views: n(t._count._all) })),
      empty: 'مفيش مشاهدات مؤهلة في النافذة دي.'
    }
  ];
  return p;
}

async function ads(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const [byType, byStatus, topCampaigns] = await Promise.all([
    prisma.adEvent.groupBy({ by: ['type'], _sum: { revenueCents: true }, _count: { _all: true }, where: { createdAt: { gte: range.from } } }),
    prisma.campaign.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.adEvent.groupBy({ by: ['campaignId'], _sum: { revenueCents: true }, _count: { _all: true }, where: { createdAt: { gte: range.from } }, orderBy: { _sum: { revenueCents: 'desc' } }, take: 8 })
  ]);
  const campaigns = topCampaigns.length
    ? await prisma.campaign.findMany({ where: { id: { in: topCampaigns.map((c) => c.campaignId) } }, select: { id: true, name: true } })
    : [];
  const nameMap = new Map(campaigns.map((c) => [c.id, c.name]));

  const impressions = byType.find((t) => t.type === 'IMPRESSION')?._count._all ?? 0;
  const clicks = byType.find((t) => t.type === 'CLICK')?._count._all ?? 0;
  const revenue = byType.reduce((a, t) => a + sum(t._sum.revenueCents), 0);

  const p = blankPayload('ads', range.key, now);
  p.kpis = [
    { label: 'ظهور', value: n(impressions) },
    { label: 'نقرات', value: n(clicks) },
    { label: 'نسبة النقر', value: impressions ? pct(clicks / impressions) : '—' },
    { label: 'إيراد محتسب', value: money(revenue) },
    { label: 'حملات نشطة', value: n(byStatus.find((s) => s.status === 'ACTIVE')?._count._all ?? 0), tone: 'jade' },
    { label: 'في انتظار المراجعة', value: n(byStatus.find((s) => s.status === 'PENDING_REVIEW')?._count._all ?? 0), tone: 'amber' }
  ];
  p.series = [{ title: 'الإيراد المحتسب (سنت)', points: await series('AdEvent', range.from, range.bucket, { value: Prisma.sql`SUM("revenueCents")` }) }];
  p.tables = [
    {
      title: 'الأحداث حسب النوع',
      columns: [
        { key: 'type', label: 'النوع' },
        { key: 'count', label: 'العدد', align: 'end' },
        { key: 'revenue', label: 'الإيراد', align: 'end' }
      ],
      rows: byType.map((t) => ({ type: t.type, count: n(t._count._all), revenue: money(sum(t._sum.revenueCents)) })),
      empty: 'مفيش أحداث إعلانية في النافذة دي.'
    },
    {
      title: 'أعلى الحملات إيرادًا',
      columns: [
        { key: 'campaign', label: 'الحملة' },
        { key: 'events', label: 'أحداث', align: 'end' },
        { key: 'revenue', label: 'الإيراد', align: 'end' }
      ],
      rows: topCampaigns.map((c) => ({ campaign: nameMap.get(c.campaignId) ?? c.campaignId.slice(0, 10), events: n(c._count._all), revenue: money(sum(c._sum.revenueCents)) })),
      empty: 'مفيش حملات.'
    },
    {
      title: 'الحملات حسب الحالة',
      columns: [
        { key: 'status', label: 'الحالة' },
        { key: 'count', label: 'العدد', align: 'end' }
      ],
      rows: byStatus.map((s) => ({ status: s.status, count: n(s._count._all) })),
      empty: 'مفيش حملات.'
    }
  ];
  return p;
}

async function security(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const hourAgo = new Date(now.getTime() - 3600_000);
  const [failedRange, failedHour, banned, suspended, staffNo2fa, sessions, rateKeys, topIps] = await Promise.all([
    prisma.loginEvent.count({ where: { ok: false, createdAt: { gte: range.from } } }),
    prisma.loginEvent.count({ where: { ok: false, createdAt: { gte: hourAgo } } }),
    prisma.user.count({ where: { status: 'BANNED' } }),
    prisma.user.count({ where: { status: 'SUSPENDED' } }),
    prisma.user.count({ where: { role: 'STAFF', totpEnabled: false } }),
    prisma.loginSession.count({ where: { revokedAt: null } }),
    prisma.rateLimit.count({ where: { expiresAt: { gt: now } } }),
    prisma.$queryRaw<{ ip: string; failures: number | bigint }[]>(Prisma.sql`
      SELECT COALESCE("ipMasked", 'غير معروف') AS ip, count(*)::bigint AS failures
      FROM "LoginEvent"
      WHERE "createdAt" >= ${range.from} AND "ok" = false
      GROUP BY 1
      HAVING count(*) >= 3
      ORDER BY failures DESC
      LIMIT 15
    `)
  ]);

  const p = blankPayload('security', range.key, now);
  p.kpis = [
    { label: 'محاولات فاشلة (النافذة)', value: n(failedRange), tone: failedRange > 0 ? 'amber' : 'jade' },
    { label: 'محاولات فاشلة (ساعة)', value: n(failedHour) },
    { label: 'حسابات محظورة', value: n(banned), tone: 'ruby' },
    { label: 'حسابات موقوفة', value: n(suspended) },
    { label: 'موظفون بدون 2FA', value: n(staffNo2fa), tone: staffNo2fa ? 'ruby' : 'jade' },
    { label: 'جلسات غير ملغاة', value: n(sessions) },
    { label: 'مفاتيح حد معدل نشطة', value: n(rateKeys) }
  ];
  p.series = [{ title: 'محاولات دخول فاشلة', points: await series('LoginEvent', range.from, range.bucket, { filter: Prisma.sql`"ok" = false` }) }];
  p.tables = [
    {
      title: 'عناوين متكررة في المحاولات الفاشلة (مقنّعة)',
      columns: [
        { key: 'ip', label: 'العنوان (مقنّع)' },
        { key: 'failures', label: 'محاولات فاشلة', align: 'end' }
      ],
      rows: topIps.map((r) => ({ ip: r.ip, failures: n(Number(r.failures)) })),
      empty: 'مفيش عنوان تكرر 3 مرات أو أكتر.',
      note: 'العناوين مخزّنة مقنّعة (آخر جزء مخفي) — كافية لرصد الإساءة بدون تخزين عنوان كامل.'
    }
  ];
  return p;
}

async function server(ctx: CollectorContext): Promise<ScreenPayload> {
  const { now } = ctx;
  const mem = process.memoryUsage();
  const latency = await dbLatency();
  const p = blankPayload('server', '1h', now);
  p.kpis = [
    { label: 'زمن تشغيل الدالة', value: `${Math.round(process.uptime())} ثانية` },
    { label: 'ذاكرة مستخدمة', value: `${Math.round(mem.heapUsed / 1024 / 1024)} MB`, hint: `من ${Math.round(mem.heapTotal / 1024 / 1024)} MB` },
    { label: 'إصدار Node', value: process.version },
    { label: 'المنطقة', value: process.env.VERCEL_REGION ?? 'غير معروفة' },
    { label: 'زمن استجابة القاعدة', value: latency < 0 ? 'غير متاح' : `${latency}ms`, tone: latency < 0 ? 'ruby' : latency > 800 ? 'amber' : 'jade' }
  ];
  p.tables = [
    {
      title: 'بيئة التشغيل',
      columns: [
        { key: 'key', label: 'البند' },
        { key: 'value', label: 'القيمة' }
      ],
      rows: [
        { key: 'VERCEL_ENV', value: process.env.VERCEL_ENV ?? 'غير معروف' },
        { key: 'VERCEL_REGION', value: process.env.VERCEL_REGION ?? 'غير معروف' },
        { key: 'commit', value: (process.env.VERCEL_GIT_COMMIT_SHA ?? 'غير معروف').slice(0, 12) },
        { key: 'branch', value: process.env.VERCEL_GIT_COMMIT_REF ?? 'غير معروف' },
        { key: 'node', value: process.version },
        { key: 'platform', value: `${process.platform}/${process.arch}` },
        { key: 'rss', value: `${Math.round(mem.rss / 1024 / 1024)} MB` }
      ]
    }
  ];
  p.unavailable.push({
    what: 'استهلاك المعالج، النطاق الترددي، والقرص',
    why: 'الدالة بتشتغل على Vercel ومفيش واجهة تقرأ منها مقاييس المضيف. اللي معروض هنا هو اللي الدالة نفسها بتقيسه فعلاً.'
  });
  return p;
}

async function database(ctx: CollectorContext): Promise<ScreenPayload> {
  const { now } = ctx;
  const samples: number[] = [];
  for (let i = 0; i < 3; i++) samples.push(await dbLatency());
  const ok = samples.every((s) => s >= 0);
  let tables: { name: string; rows: number | bigint }[] = [];
  let size = 'غير متاح';
  let migrations = -1;
  if (ok) {
    try {
      tables = await prisma.$queryRaw<{ name: string; rows: number | bigint }[]>(Prisma.sql`
        SELECT relname AS name, n_live_tup AS rows FROM pg_stat_user_tables ORDER BY n_live_tup DESC LIMIT 25
      `);
      const sizeRow = await prisma.$queryRaw<{ size: string }[]>(Prisma.sql`SELECT pg_size_pretty(pg_database_size(current_database())) AS size`);
      size = sizeRow[0]?.size ?? 'غير متاح';
      const mig = await prisma.$queryRaw<{ c: number | bigint }[]>(Prisma.sql`SELECT count(*)::bigint AS c FROM "_prisma_migrations"`);
      migrations = Number(mig[0]?.c ?? -1);
    } catch {
      migrations = -1;
    }
  }
  const sorted = [...samples].sort((a, b) => a - b);

  const p = blankPayload('database', '1h', now);
  p.kpis = [
    { label: 'الحالة', value: ok ? 'متصلة' : 'غير متاحة', tone: ok ? 'jade' : 'ruby' },
    { label: 'زمن الاستجابة (وسيط)', value: ok ? `${sorted[1]}ms` : '—' },
    { label: 'حجم القاعدة', value: size },
    { label: 'جداول عليها بيانات', value: n(tables.filter((t) => Number(t.rows) > 0).length) },
    { label: 'ترحيلات مطبقة', value: migrations >= 0 ? n(migrations) : 'غير متاح' }
  ];
  p.tables = [
    {
      title: 'أكبر الجداول (تقديري من إحصاءات Postgres)',
      columns: [
        { key: 'name', label: 'الجدول' },
        { key: 'rows', label: 'صفوف (تقديري)', align: 'end' }
      ],
      rows: tables.map((t) => ({ name: t.name, rows: n(Number(t.rows)) })),
      empty: 'مفيش بيانات.',
      note: 'الأرقام من pg_stat_user_tables — تقديرات محرّك القاعدة، بتتحدّث مع ANALYZE.'
    }
  ];
  if (migrations < 0) {
    p.unavailable.push({ what: 'عدد الترحيلات', why: 'جدول _prisma_migrations مش موجود في قاعدة البيانات الحالية.' });
  }
  return p;
}

/** Route groups the platform exposes. Static documentation, shown as such. */
export const API_ROUTE_GROUPS: { group: string; base: string; auth: string; note: string }[] = [
  { group: 'المصادقة', base: '/api/auth/*', auth: 'عام + جلسة', note: 'دخول، خروج، 2FA، استعادة كلمة السر' },
  { group: 'الحساب', base: '/api/account/*', auth: 'جلسة', note: 'الملف، الأمان، الجلسات، الأجهزة' },
  { group: 'الإدارة', base: '/api/admin/*', auth: 'موظف + 2FA + صلاحية', note: 'لوحة الإدارة وشاشات القيادة' },
  { group: 'الفيديو', base: '/api/feed, /api/videos', auth: 'عام/جلسة', note: 'التغذية، المشاهدة، الرفع' },
  { group: 'الألعاب والكازينو', base: '/api/games, /api/casino', auth: 'جلسة', note: 'جولات موثّقة من الخادم' },
  { group: 'المحافظ والنقاط', base: '/api/earnings, /api/wallet', auth: 'جلسة', note: 'دفاتر مستقلة، سحب يدوي' },
  { group: 'الإشعارات', base: '/api/notifications', auth: 'جلسة', note: 'داخل التطبيق، Web Push، Telegram' },
  { group: 'الذكاء الاصطناعي', base: '/api/ai/*', auth: 'جلسة + حد معدل', note: 'المساعد، التسميات، التحويل لدعم بشري' },
  { group: 'الويب هوك', base: '/api/admob, /api/offerwall', auth: 'توقيع/سر', note: 'تحقق خادم-لخادم من المكافآت' },
  { group: 'الصحة', base: '/api/health', auth: 'عام', note: 'فحص اتصال القاعدة' }
];

async function api(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const hourAgo = new Date(now.getTime() - 3600_000);
  const [latency, rateKeys, adSsv, offerwall, notifications, pushSubs, fcm] = await Promise.all([
    dbLatency(),
    prisma.rateLimit.count({ where: { expiresAt: { gt: now } } }),
    prisma.adEvent.count({ where: { createdAt: { gte: hourAgo } } }),
    prisma.offerwallConversion.count({ where: { createdAt: { gte: range.from } } }),
    prisma.notification.count({ where: { createdAt: { gte: range.from } } }),
    prisma.pushSubscription.count(),
    prisma.fcmToken.count()
  ]);

  const p = blankPayload('api', range.key, now);
  p.kpis = [
    { label: 'زمن استجابة القاعدة', value: latency < 0 ? 'غير متاح' : `${latency}ms`, tone: latency < 0 ? 'ruby' : 'jade' },
    { label: 'مفاتيح حد معدل نشطة', value: n(rateKeys) },
    { label: 'أحداث إعلانية (ساعة)', value: n(adSsv) },
    { label: 'تحويلات offerwall', value: n(offerwall) },
    { label: 'إشعارات في النافذة', value: n(notifications) },
    { label: 'اشتراكات Web Push', value: n(pushSubs) },
    { label: 'أجهزة FCM', value: n(fcm) }
  ];
  p.tables = [
    {
      title: 'مسارات المنصة',
      columns: [
        { key: 'group', label: 'المجموعة' },
        { key: 'base', label: 'المسار' },
        { key: 'auth', label: 'الحماية' },
        { key: 'note', label: 'ملاحظة' }
      ],
      rows: API_ROUTE_GROUPS.map((g) => ({ group: g.group, base: g.base, auth: g.auth, note: g.note })),
      note: 'دي خريطة المسارات من الكود، مش أرقام استخدام.'
    }
  ];
  p.unavailable.push({
    what: 'عدد الطلبات لكل مسار وزمن استجابتها',
    why: 'المنصة مش بتسجّل عدّاد طلبات لكل مسار (ده هيحتاج تسجيل على كل نداء). المعروض هو اللي مسجّل فعلاً: حدود المعدل، أحداث الإعلانات، تحويلات العروض، والإشعارات.'
  });
  return p;
}

async function ai(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  let cfg: Awaited<ReturnType<typeof loadAiConfig>> | null = null;
  let error: string | null = null;
  try {
    cfg = await loadAiConfig();
  } catch (e) {
    error = e instanceof Error ? e.message : 'تعذّر قراءة الإعداد';
  }
  const [tickets, handoffs] = await Promise.all([
    prisma.supportTicket.count({ where: { createdAt: { gte: range.from } } }),
    prisma.supportTicket.count({ where: { createdAt: { gte: range.from }, department: { not: null } } })
  ]);

  const p = blankPayload('ai', range.key, now);
  p.kpis = [
    { label: 'المزوّد', value: cfg?.label ?? '—' },
    { label: 'الموديل', value: cfg?.model ?? '—' },
    { label: 'مصدر المفتاح', value: cfg?.source === 'database' ? 'قاعدة البيانات' : cfg?.source === 'env' ? 'متغيرات البيئة' : 'غير موجود', tone: cfg?.source === 'none' ? 'ruby' : 'jade' },
    { label: 'المفتاح', value: cfg?.key ? 'موجود' : 'مفقود', tone: cfg?.key ? 'jade' : 'ruby' },
    { label: 'تذاكر في النافذة', value: n(tickets) },
    { label: 'محوّلة لقسم', value: n(handoffs) }
  ];
  p.tables = [
    {
      title: 'الإعداد الفعّال',
      columns: [
        { key: 'key', label: 'البند' },
        { key: 'value', label: 'القيمة' }
      ],
      rows: [
        { key: 'provider', value: cfg?.provider ?? '—' },
        { key: 'model', value: cfg?.model ?? '—' },
        { key: 'baseUrl', value: cfg?.baseUrl ?? '—' },
        { key: 'source', value: cfg?.source ?? '—' },
        { key: 'key', value: cfg?.key ? `موجود (${cfg.key.length} حرف)` : 'مفقود' }
      ],
      note: 'المفتاح نفسه لا يُعرض ولا يُرسل للمتصفح — الحالة بس.'
    }
  ];
  if (error) p.notes.push(`تعذّر قراءة إعداد الذكاء الاصطناعي: ${error}`);
  p.unavailable.push({
    what: 'عدد نداءات الموديل وتكلفتها',
    why: 'مفيش عدّاد لكل نداء ذكاء اصطناعي مسجّل في القاعدة. زر «اختبار الاتصال» بيعمل نداء حقيقي ويرجّع الحالة وزمن الاستجابة، وده اللي متاح الآن.'
  });
  return p;
}

async function health(ctx: CollectorContext): Promise<ScreenPayload> {
  const { now } = ctx;
  const latency = await dbLatency();
  const settings = await getSettings().catch(() => null);
  const cfg = await loadAiConfig().catch(() => null);
  const lastBackup = await prisma.backupRun.findFirst({ orderBy: { createdAt: 'desc' } }).catch(() => null);
  const staffNo2fa = await prisma.user.count({ where: { role: 'STAFF', totpEnabled: false } });
  const activeWindow = await prisma.maintenanceWindow
    .findFirst({ where: { startsAt: { lte: now }, endsAt: { gte: now } } })
    .catch(() => null);

  const checks: { check: string; state: string; evidence: string; tone: string }[] = [
    { check: 'قاعدة البيانات', state: latency >= 0 ? 'جاهزة' : 'متوقفة', evidence: latency >= 0 ? `استجابة ${latency}ms` : 'فشل الاتصال', tone: latency >= 0 ? 'جيد' : 'خطر' },
    { check: 'تخزين الوسائط (Cloudinary)', state: storageConfigured() ? 'مُعد' : 'ناقص إعداد', evidence: storageConfigured() ? 'مفتاح واسم وسر موجودين' : 'محتاج CLOUDINARY_* في البيئة', tone: storageConfigured() ? 'جيد' : 'تحذير' },
    { check: 'البريد (Resend/Brevo)', state: emailConfigured() ? 'مُعد' : 'ناقص إعداد', evidence: emailConfigured() ? 'مفتاح موجود' : 'مفيش مفتاح بريد', tone: emailConfigured() ? 'جيد' : 'تحذير' },
    { check: 'الذكاء الاصطناعي', state: cfg?.key ? 'مُعد' : 'ناقص إعداد', evidence: cfg?.key ? `${cfg.label} · ${cfg.model}` : 'مفيش مفتاح', tone: cfg?.key ? 'جيد' : 'تحذير' },
    { check: 'Telegram', state: process.env.TELEGRAM_BOT_TOKEN ? 'مُعد' : 'ناقص إعداد', evidence: process.env.TELEGRAM_BOT_TOKEN ? 'توكن البوت موجود' : 'مفيش توكن', tone: process.env.TELEGRAM_BOT_TOKEN ? 'جيد' : 'تحذير' },
    { check: 'Web Push', state: process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ? 'مُعد' : 'ناقص إعداد', evidence: 'مفاتيح VAPID', tone: process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ? 'جيد' : 'تحذير' },
    { check: 'المصادقة الثنائية للموظفين', state: staffNo2fa === 0 ? 'سليمة' : `${staffNo2fa} حساب ناقص`, evidence: 'كل حساب موظف لازم 2FA', tone: staffNo2fa === 0 ? 'جيد' : 'خطر' },
    { check: 'النسخ الاحتياطي', state: lastBackup ? 'مسجّل' : 'غير موجود', evidence: lastBackup ? `آخر نسخة ${ago(lastBackup.createdAt, now)}` : 'مفيش نسخة — محتاج توكن GitHub بصلاحية workflow', tone: lastBackup ? 'جيد' : 'تحذير' },
    { check: 'وضع الصيانة', state: settings?.maintenanceMode || activeWindow ? 'مفعّل' : 'مغلق', evidence: activeWindow ? `نافذة لحد ${cairoTime(activeWindow.endsAt)}` : 'مفيش نافذة نشطة', tone: settings?.maintenanceMode || activeWindow ? 'تحذير' : 'جيد' },
    { check: 'السحب', state: settings?.payoutsEnabled ? 'مفعّل' : 'معطّل', evidence: 'السحب يدوي بالكامل', tone: 'جيد' }
  ];

  const p = blankPayload('health', '1h', now);
  const bad = checks.filter((c) => c.tone === 'خطر').length;
  const warn = checks.filter((c) => c.tone === 'تحذير').length;
  p.kpis = [
    { label: 'فحوصات', value: n(checks.length) },
    { label: 'سليمة', value: n(checks.length - bad - warn), tone: 'jade' },
    { label: 'تحذيرات', value: n(warn), tone: 'amber' },
    { label: 'أعطال', value: n(bad), tone: bad ? 'ruby' : 'muted' }
  ];
  p.tables = [
    {
      title: 'حالة التكاملات',
      columns: [
        { key: 'check', label: 'الفحص' },
        { key: 'state', label: 'الحالة' },
        { key: 'evidence', label: 'الدليل' }
      ],
      rows: checks.map((c) => ({ check: c.check, state: c.state, evidence: c.evidence })),
      note: 'كل فحص بيقول دليله: متغير بيئة موجود، أو نتيجة استعلام حقيقي.'
    }
  ];
  return p;
}

async function analytics(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const [signups, views, qualified, points, tickets, bets, countries] = await Promise.all([
    series('User', range.from, range.bucket),
    series('ViewEvent', range.from, range.bucket),
    series('ViewEvent', range.from, range.bucket, { filter: Prisma.sql`"qualified" = true` }),
    series('PointsLedger', range.from, range.bucket, { value: Prisma.sql`SUM("amount")`, filter: Prisma.sql`"amount" > 0` }),
    series('SupportTicket', range.from, range.bucket),
    series('CasinoBet', range.from, range.bucket, { value: Prisma.sql`SUM("betPoints")` }),
    prisma.loginEvent.groupBy({ by: ['country'], _count: { _all: true }, where: { createdAt: { gte: range.from }, country: { not: null } }, orderBy: { _count: { country: 'desc' } }, take: 8 })
  ]);

  const total = (s: { y: number }[]) => s.reduce((a, p) => a + p.y, 0);
  const p = blankPayload('analytics', range.key, now);
  p.kpis = [
    { label: 'تسجيلات', value: n(total(signups)), tone: 'gold' },
    { label: 'مشاهدات', value: n(total(views)) },
    { label: 'مؤهلة', value: n(total(qualified)) },
    { label: 'نقاط صادرة', value: n(total(points)) },
    { label: 'تذاكر', value: n(total(tickets)) },
    { label: 'رهانات (نقاط)', value: n(total(bets)) }
  ];
  p.series = [
    { title: 'تسجيلات', points: signups },
    { title: 'مشاهدات', points: views },
    { title: 'مشاهدات مؤهلة', points: qualified },
    { title: 'نقاط صادرة', points: points },
    { title: 'تذاكر دعم', points: tickets },
    { title: 'رهانات (نقاط)', points: bets }
  ];
  p.tables = [
    {
      title: 'أعلى الدول في النافذة',
      columns: [
        { key: 'country', label: 'الدولة' },
        { key: 'logins', label: 'دخول', align: 'end' }
      ],
      rows: countries.map((c) => ({ country: c.country ?? '—', logins: n(c._count._all) })),
      empty: 'مفيش سجلات دخول.'
    }
  ];
  p.notes.push('السلاسل مجمّعة بالساعة أو باليوم حسب النافذة، بتوقيت القاهرة.');
  return p;
}

async function events(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const [audit, users, videos, payouts, tickets] = await Promise.all([
    prisma.auditLog.findMany({ where: { createdAt: { gte: range.from } }, orderBy: { createdAt: 'desc' }, take: 40, include: { actor: { select: { username: true } } } }),
    prisma.user.findMany({ where: { createdAt: { gte: range.from } }, orderBy: { createdAt: 'desc' }, take: 15, select: { username: true, createdAt: true } }),
    prisma.video.findMany({ where: { createdAt: { gte: range.from } }, orderBy: { createdAt: 'desc' }, take: 15, select: { id: true, title: true, caption: true, createdAt: true, status: true } }),
    prisma.payout.findMany({ where: { requestedAt: { gte: range.from } }, orderBy: { requestedAt: 'desc' }, take: 15, include: { user: { select: { username: true } } } }),
    prisma.supportTicket.findMany({ where: { createdAt: { gte: range.from } }, orderBy: { createdAt: 'desc' }, take: 15, select: { id: true, subject: true, createdAt: true, status: true } })
  ]);

  type Ev = { at: Date; type: string; actor: string; detail: string; link: string };
  const merged: Ev[] = [
    ...audit.map((a) => ({ at: a.createdAt, type: a.action, actor: a.actor?.username ?? 'النظام', detail: a.targetType ? `${a.targetType}` : '—', link: '/admin/audit' })),
    ...users.map((u) => ({ at: u.createdAt, type: 'تسجيل جديد', actor: u.username, detail: 'حساب جديد', link: '/admin/users' })),
    ...videos.map((v) => ({ at: v.createdAt, type: 'فيديو', actor: '—', detail: `${v.status}: ${v.title || v.caption.slice(0, 40)}`, link: `/v/${v.id}` })),
    ...payouts.map((p) => ({ at: p.requestedAt, type: 'طلب سحب', actor: p.user?.username ?? '—', detail: `${money(p.amountCents, p.currency)} · ${p.status}`, link: '/admin/payouts' })),
    ...tickets.map((t) => ({ at: t.createdAt, type: 'تذكرة', actor: '—', detail: `${t.status}: ${t.subject.slice(0, 40)}`, link: '/admin/tickets' }))
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const p = blankPayload('events', range.key, now);
  p.kpis = [
    { label: 'أحداث في النافذة', value: n(merged.length) },
    { label: 'قيود تدقيق', value: n(audit.length) },
    { label: 'تسجيلات', value: n(users.length) },
    { label: 'فيديوهات', value: n(videos.length) },
    { label: 'طلبات سحب', value: n(payouts.length) },
    { label: 'تذاكر', value: n(tickets.length) }
  ];
  p.tables = [
    {
      title: 'التدفق الزمني',
      columns: [
        { key: 'time', label: 'الوقت' },
        { key: 'type', label: 'النوع' },
        { key: 'actor', label: 'المنفّذ' },
        { key: 'detail', label: 'التفاصيل' }
      ],
      rows: merged.slice(0, 80).map((e) => ({ time: cairoTime(e.at), type: e.type, actor: e.actor, detail: e.detail })),
      empty: 'مفيش أحداث في النافذة دي.',
      note: 'مصادر التدفق: سجل العمليات، التسجيلات، الفيديوهات، طلبات السحب، والتذاكر.'
    }
  ];
  return p;
}

async function alerts(ctx: CollectorContext): Promise<ScreenPayload> {
  const { now } = ctx;
  const hourAgo = new Date(now.getTime() - 3600_000);
  const [
    payoutsWaiting,
    openTickets,
    openReports,
    drafts,
    failedLoginsHour,
    staffWithout2fa,
    lastBackup,
    latency,
    cfg,
    settings,
    activeWindow,
    pendingVerifications,
    pendingCampaigns
  ] = await Promise.all([
    prisma.payout.count({ where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } } }),
    prisma.supportTicket.count({ where: { status: 'OPEN' } }),
    prisma.report.count({ where: { status: 'OPEN' } }),
    prisma.video.count({ where: { status: 'DRAFT' } }),
    prisma.loginEvent.count({ where: { ok: false, createdAt: { gte: hourAgo } } }),
    prisma.user.count({ where: { role: 'STAFF', totpEnabled: false } }),
    prisma.backupRun.findFirst({ orderBy: { createdAt: 'desc' } }).catch(() => null),
    dbLatency(),
    loadAiConfig().catch(() => null),
    getSettings().catch(() => null),
    prisma.maintenanceWindow.findFirst({ where: { startsAt: { lte: now }, endsAt: { gte: now } } }).catch(() => null),
    prisma.verificationRequest.count({ where: { status: 'PENDING' } }),
    prisma.campaign.count({ where: { status: 'PENDING_REVIEW' } })
  ]);

  const snapshot = {
    payoutsWaiting,
    openTickets,
    openReports,
    drafts,
    failedLoginsHour,
    staffWithout2fa,
    backupAgeHours: lastBackup ? (now.getTime() - lastBackup.createdAt.getTime()) / 3600_000 : null,
    dbLatencyMs: latency < 0 ? 99999 : latency,
    aiConfigured: Boolean(cfg?.key),
    maintenanceActive: Boolean(settings?.maintenanceMode || activeWindow),
    pendingVerifications,
    pendingCampaigns
  };
  const list = deriveAlerts(snapshot);
  const counts = alertCounts(list);

  const p = blankPayload('alerts', '1h', now);
  p.kpis = [
    { label: 'حرجة', value: n(counts.critical), tone: counts.critical ? 'ruby' : 'muted' },
    { label: 'تحذيرات', value: n(counts.warning), tone: counts.warning ? 'amber' : 'muted' },
    { label: 'معلومات', value: n(counts.info) },
    { label: 'آخر نسخة احتياطية', value: lastBackup ? ago(lastBackup.createdAt, now) : 'مفيش', tone: lastBackup ? 'muted' : 'amber' }
  ];
  p.tables = [
    {
      title: 'التنبيهات النشطة',
      columns: [
        { key: 'severity', label: 'الخطورة' },
        { key: 'title', label: 'التنبيه' },
        { key: 'detail', label: 'الأساس' }
      ],
      rows: list.map((a) => ({ severity: a.severity === 'critical' ? 'حرج' : a.severity === 'warning' ? 'تحذير' : 'معلومة', title: a.title, detail: a.detail })),
      empty: 'مفيش تنبيهات نشطة — كل الحدود تحت المستوى.',
      note: 'كل تنبيه مربوط بحد رقمي واضح، والأرقام دي محسوبة لحظيًا.'
    }
  ];
  return p;
}

async function performance(ctx: CollectorContext): Promise<ScreenPayload> {
  const { range, now } = ctx;
  const samples: number[] = [];
  for (let i = 0; i < 3; i++) samples.push(await dbLatency());
  const [signups, views, points, tickets, latencySeries] = await Promise.all([
    series('User', range.from, range.bucket),
    series('ViewEvent', range.from, range.bucket),
    series('PointsLedger', range.from, range.bucket, { value: Prisma.sql`SUM("amount")` }),
    series('SupportTicket', range.from, range.bucket),
    prisma.$queryRaw<{ x: string; y: number | bigint }[]>(Prisma.sql`
      SELECT to_char(date_trunc(${range.bucket}::text, "createdAt" AT TIME ZONE 'Africa/Cairo'), 'YYYY-MM-DD HH24:MI') AS x,
             count(*)::bigint AS y
      FROM "LoginEvent"
      WHERE "createdAt" >= ${range.from} AND "ok" = true
      GROUP BY 1 ORDER BY 1 ASC
    `)
  ]);

  const p = blankPayload('performance', range.key, now);
  const ok = samples.filter((s) => s >= 0);
  p.kpis = [
    { label: 'زمن استجابة القاعدة (وسيط)', value: ok.length ? `${[...ok].sort((a, b) => a - b)[Math.floor(ok.length / 2)]}ms` : 'غير متاح' },
    { label: 'عيّنات', value: n(samples.length) },
    { label: 'ذاكرة الدالة', value: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)} MB` },
    { label: 'مدة التشغيل', value: `${Math.round(process.uptime())}s` }
  ];
  p.series = [
    { title: 'تسجيلات', points: signups },
    { title: 'مشاهدات', points: views },
    { title: 'نقاط صادرة', points: points },
    { title: 'تذاكر', points: tickets },
    { title: 'عمليات دخول ناجحة', points: latencySeries.map((r) => ({ x: String(r.x), y: Number(r.y) })) }
  ];
  p.tables = [
    {
      title: 'عيّنات زمن الاستجابة',
      columns: [
        { key: 'i', label: '#', align: 'end' },
        { key: 'ms', label: 'زمن الاستجابة', align: 'end' }
      ],
      rows: samples.map((s, i) => ({ i: String(i + 1), ms: s < 0 ? 'فشل' : `${s}ms` })),
      note: 'كل عيّنة استعلام SELECT 1 حقيقي على القاعدة.'
    }
  ];
  return p;
}

async function quickActions(ctx: CollectorContext): Promise<ScreenPayload> {
  const { now } = ctx;
  const [payouts, tickets, reports, drafts, verifications, campaigns] = await Promise.all([
    prisma.payout.count({ where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } } }),
    prisma.supportTicket.count({ where: { status: 'OPEN' } }),
    prisma.report.count({ where: { status: 'OPEN' } }),
    prisma.video.count({ where: { status: 'DRAFT' } }),
    prisma.verificationRequest.count({ where: { status: 'PENDING' } }),
    prisma.campaign.count({ where: { status: 'PENDING_REVIEW' } })
  ]);

  const actions: { label: string; href: string; count: number; perm: string; note: string }[] = [
    { label: 'مراجعة طلبات السحب', href: '/admin/payouts', count: payouts, perm: 'payouts.review', note: 'سحب يدوي' },
    { label: 'تذاكر الدعم المفتوحة', href: '/admin/tickets', count: tickets, perm: 'support.read', note: 'محادثات محوّلة' },
    { label: 'البلاغات المفتوحة', href: '/admin/reports', count: reports, perm: 'reports.read', note: 'محتوى ومستخدمون' },
    { label: 'فيديوهات للمراجعة', href: '/admin/videos', count: drafts, perm: 'videos.read', note: 'قائمة المراجعة' },
    { label: 'طلبات التوثيق', href: '/admin/verifications', count: verifications, perm: 'users.read', note: 'شارة التوثيق' },
    { label: 'حملات للمراجعة', href: '/admin/campaigns', count: campaigns, perm: 'ads.read', note: 'قبل النشر' },
    { label: 'إدارة المستخدمين', href: '/admin/users', count: 0, perm: 'users.read', note: 'بحث وحظر وأدوار' },
    { label: 'الموظفون والورديات', href: '/admin/staff', count: 0, perm: 'staff.shifts', note: 'جدولة ومواعيد' },
    { label: 'سجل العمليات', href: '/admin/audit', count: 0, perm: 'audit.read', note: 'كل إجراء موثّق' },
    { label: 'إعدادات المنصة', href: '/admin/settings', count: 0, perm: 'settings.read', note: 'خصائص وأمان' }
  ];
  const perms = new Set(ctx.permissions);
  const allowed = ctx.isRoot ? actions : actions.filter((a) => perms.has(a.perm));

  const p = blankPayload('quick-actions', '1h', now);
  p.kpis = [
    { label: 'إجراءات متاحة لك', value: n(allowed.length) },
    { label: 'فيها شغل معلّق', value: n(allowed.filter((a) => a.count > 0).length), tone: 'amber' }
  ];
  p.tables = [
    {
      title: 'اختصارات',
      columns: [
        { key: 'label', label: 'الإجراء' },
        { key: 'count', label: 'معلّق', align: 'end' },
        { key: 'note', label: 'ملاحظة' }
      ],
      rows: allowed.map((a) => ({ label: a.label, count: a.count ? n(a.count) : '—', note: a.note })),
      note: 'كل اختصار بيفتح صفحة موجودة بالفعل في لوحة الإدارة.'
    }
  ];
  return p;
}

/* ------------------------------------------------------------------ registry */

export const COLLECTORS: Record<CommandScreenKey, Collector> = {
  overview,
  map,
  'live-users': liveUsers,
  staff,
  financial,
  withdrawals,
  games,
  video,
  ads,
  security,
  server,
  database,
  api,
  ai,
  health,
  analytics,
  events,
  alerts,
  performance,
  'quick-actions': quickActions
};

export async function collectScreen(key: CommandScreenKey, ctx: CollectorContext): Promise<ScreenPayload> {
  const collector = COLLECTORS[key];
  if (!collector) throw new Error(`no collector for screen ${key}`);

  // The permission a screen declares in SCREENS is enforced here, at the one
  // place every caller goes through (stream, consoles API, export). Callers
  // used to be trusted to check it, which meant a new caller could read a
  // financial screen without anyone noticing.
  const def = screenByKey(key);
  if (def && !ctx.isRoot && !ctx.permissions.includes(def.permission)) {
    throw new ApiError(403, `هذه الشاشة تحتاج صلاحية: ${def.permission}`, 'FORBIDDEN');
  }
  const started = Date.now();
  const timeoutMs = ctx.timeoutMs ?? COLLECT_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiError(504, 'الشاشة اتأخرت في تجميع البيانات — جرّب تاني أو ضيّق النافذة الزمنية', 'COLLECT_TIMEOUT')), timeoutMs);
  });

  try {
    const payload = await Promise.race([collector(ctx), deadline]);
    payload.notes.push(`زمن تجميع البيانات: ${Date.now() - started}ms`);
    return payload;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Export columns for a payload: every table is exportable as CSV. */
export function exportColumns(payload: ScreenPayload) {
  const tables = payload.tables.map((t) => ({ title: t.title, columns: t.columns, rows: t.rows }));
  const kpis = [{ key: 'label', label: 'المؤشر' }, { key: 'value', label: 'القيمة' }];
  return { tables, kpiColumns: kpis, kpiRows: payload.kpis.map((k) => ({ label: k.label, value: k.value })) };
}

export { bucketLabel };
