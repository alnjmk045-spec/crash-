import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { DEPARTMENTS, PERMISSIONS, isRootActor, permissionsFor, requirePermission, type Permission } from '@/lib/rbac';
import { ApiError, fail, handleError, ok, readJson } from '@/lib/http';
import { audit } from '@/lib/audit';
import { getSettings, setSetting } from '@/lib/settings';
import { LEADERBOARD_ENABLED, SPORTS_ENABLED } from '@/lib/feature-flags';
import { listFlags, invalidateFlags } from '@/lib/command/flags';
import { consoleByKey } from '@/lib/command/consoles';
import { DATASETS, datasetByKey, runReport, dimensionLabel, type DimensionKey, type ReportResult } from '@/lib/command/reports';
import { scoreSignal, withStatus, FRAUD_KIND_LABELS, type FraudKind } from '@/lib/command/fraud';
import { parseRange } from '@/lib/command/range';
import { toCsv } from '@/lib/command/csv';
import { isFlagEnabled } from '@/lib/command/flags';
import { cairoTime, money, n } from '@/lib/command/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: { console: string } };

/* ------------------------------------------------------------------ helpers */

async function dbLatency(): Promise<number> {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Date.now() - started;
  } catch {
    return -1;
  }
}

/** Tables the metadata snapshot counts. Fixed list, no client input. */
const SNAPSHOT_TABLES = ['User', 'Profile', 'Video', 'ViewEvent', 'PointsLedger', 'EarningsLedger', 'Payout', 'WalletAccount', 'WalletEntry', 'CasinoBet', 'GameSession', 'SupportTicket', 'Report', 'AuditLog', 'Notification', 'LoginEvent', 'LoginSession', 'Campaign', 'AdEvent', 'Setting'] as const;

async function tableCounts(): Promise<{ table: string; rows: number }[]> {
  const out: { table: string; rows: number }[] = [];
  for (const table of SNAPSHOT_TABLES) {
    try {
      const rows = await prisma.$queryRaw<{ c: number | bigint }[]>(Prisma.sql`SELECT count(*)::bigint AS c FROM ${Prisma.raw(`"${table}"`)}`);
      out.push({ table, rows: Number(rows[0]?.c ?? 0) });
    } catch {
      out.push({ table, rows: -1 });
    }
  }
  return out;
}

/* --------------------------------------------------------------------- roles */

async function rolesData() {
  const staff = await prisma.staffMember.findMany({
    include: { user: { select: { id: true, username: true, email: true, role: true, totpEnabled: true, status: true, lastActiveAt: true } } }
  });
  const roleCounts = await prisma.user.groupBy({ by: ['role'], _count: { _all: true } });
  return {
    staff: staff.map((s) => ({
      userId: s.userId,
      username: s.user.username,
      email: s.user.email,
      department: s.department,
      title: s.title,
      permissions: s.permissions,
      active: s.active,
      totpEnabled: s.user.totpEnabled,
      status: s.user.status,
      lastActiveAt: s.user.lastActiveAt ? s.user.lastActiveAt.toISOString() : null
    })),
    catalogue: Object.entries(PERMISSIONS).map(([key, label]) => ({ key, label })),
    departments: Object.entries(DEPARTMENTS).map(([key, d]) => ({ key, label: d.labelAr, permissions: d.permissions })),
    roleCounts: roleCounts.map((r) => ({ role: r.role, count: r._count._all }))
  };
}

/* --------------------------------------------------------------------- flags */

async function flagsData() {
  const dbFlags = await listFlags();
  const settings = await getSettings();
  return {
    db: dbFlags,
    settings: [
      { key: 'adsEnabled', label: 'الإعلانات', enabled: settings.adsEnabled, sensitive: false, note: 'إظهار مواضع الإعلانات' },
      { key: 'gamesEnabled', label: 'الألعاب', enabled: settings.gamesEnabled, sensitive: false, note: 'قسم الألعاب' },
      { key: 'uploadsEnabled', label: 'الرفع', enabled: settings.uploadsEnabled, sensitive: false, note: 'رفع الفيديوهات' },
      { key: 'registrationOpen', label: 'التسجيل مفتوح', enabled: settings.registrationOpen, sensitive: false, note: 'حسابات جديدة' },
      { key: 'casinoEnabled', label: 'الكازينو', enabled: settings.casinoEnabled, sensitive: true, note: 'قسم الكازينو (نقاط ترفيهية فقط)' },
      { key: 'payoutsEnabled', label: 'السحب', enabled: settings.payoutsEnabled, sensitive: true, note: 'طلبات السحب اليدوية' }
    ],
    env: [
      { key: 'LEADERBOARD_ENABLED', label: 'لوحة المتصدرين', enabled: LEADERBOARD_ENABLED, note: 'متغير بيئة — يحتاج إعادة نشر' },
      { key: 'SPORTS_ENABLED', label: 'الرياضة', enabled: SPORTS_ENABLED, note: 'متغير بيئة — يحتاج إعادة نشر' }
    ]
  };
}

/* -------------------------------------------------------------------- backup */

async function backupData() {
  const [runs, latency, counts] = await Promise.all([
    prisma.backupRun.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    dbLatency(),
    tableCounts()
  ]);
  return {
    runs: runs.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    latencyMs: latency,
    counts,
    capabilities: [
      { name: 'لقطة وصفية من داخل المنصة', available: true, why: 'بتتولّد من الدالة وبتنزل كملف JSON فيه عدّادات كل جدول.' },
      { name: 'نسخ مجدول تلقائي (GitHub Actions)', available: false, why: 'محتاج توكن GitHub بصلاحية workflow — لسه مش موجود.' },
      { name: 'نسخة كاملة قابلة للاستعادة', available: false, why: 'محتاج وصول لملف القاعدة نفسه (pg_dump) — مش متاح من داخل Vercel.' },
      { name: 'استعادة من نسخة', available: false, why: 'مفيش نسخة كاملة تتستعاد. زر الاستعادة مش موجود عن قصد.' }
    ]
  };
}

/* --------------------------------------------------------------- maintenance */

async function maintenanceData() {
  const now = new Date();
  const [settings, windows] = await Promise.all([
    getSettings(),
    prisma.maintenanceWindow.findMany({ orderBy: { startsAt: 'desc' }, take: 20 })
  ]);
  const active = windows.find((w) => w.startsAt <= now && w.endsAt >= now) ?? null;
  return {
    maintenanceMode: settings.maintenanceMode,
    activeWindow: active ? { id: active.id, startsAt: active.startsAt.toISOString(), endsAt: active.endsAt.toISOString(), note: active.note } : null,
    windows: windows.map((w) => ({ id: w.id, startsAt: w.startsAt.toISOString(), endsAt: w.endsAt.toISOString(), scope: w.scope, note: w.note, createdBy: w.createdBy })),
    now: now.toISOString()
  };
}

/* -------------------------------------------------------------- integrations */

async function integrationsData() {
  const cfg = await prisma.setting.findMany({ where: { key: { startsWith: 'ai.' } } }).catch(() => []);
  const aiKey = cfg.find((c) => c.key === 'ai.apiKey');
  const aiModel = cfg.find((c) => c.key === 'ai.model');
  const [pushSubs, fcm, tickets, offerwall] = await Promise.all([
    prisma.pushSubscription.count(),
    prisma.fcmToken.count(),
    prisma.supportTicket.count(),
    prisma.offerwallConversion.count().catch(() => 0)
  ]);
  return {
    items: [
      { name: 'قاعدة البيانات (Postgres)', configured: (await dbLatency()) >= 0, evidence: 'اتصال Prisma', link: '/admin/command/database', note: 'كل شيء يعتمد عليها' },
      { name: 'Google Gemini / مزوّد AI', configured: Boolean(aiKey || process.env.AI_API_KEY), evidence: aiKey ? 'مفتاح في قاعدة البيانات' : process.env.AI_API_KEY ? 'مفتاح في متغيرات البيئة' : 'مفيش مفتاح', link: '/admin/ai', note: `الموديل: ${(aiModel?.value as string) ?? process.env.AI_MODEL ?? 'غير محدد'}` },
      { name: 'Cloudinary (وسائط)', configured: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET), evidence: 'CLOUDINARY_*', link: '/admin/videos', note: 'رفع الفيديوهات والصور' },
      { name: 'Resend / Brevo (بريد)', configured: Boolean(process.env.RESEND_API_KEY || process.env.BREVO_API_KEY), evidence: 'RESEND_API_KEY', link: '/admin/settings', note: 'بريد التحقق والاستعادة' },
      { name: 'Telegram', configured: Boolean(process.env.TELEGRAM_BOT_TOKEN), evidence: 'TELEGRAM_BOT_TOKEN', link: '/admin/broadcast', note: 'إشعارات المالك' },
      { name: 'Web Push (VAPID)', configured: Boolean(process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY), evidence: `${n(pushSubs)} اشتراك مسجّل`, link: '/admin/broadcast', note: 'إشعارات المتصفح' },
      { name: 'Firebase (APK)', configured: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FCM_SERVER_KEY), evidence: `${n(fcm)} جهاز مسجّل`, link: '/admin/app-update', note: 'إشعارات تطبيق الأندرويد' },
      { name: 'Monlix offerwall', configured: Boolean(process.env.MONLIX_API_KEY || process.env.OFFERWALL_SECRET), evidence: `${n(offerwall)} تحويل مسجّل`, link: '/admin/offerwall', note: 'محتاج بيانات من Kareem' },
      { name: 'تذاكر الدعم', configured: true, evidence: `${n(tickets)} تذكرة`, link: '/admin/tickets', note: 'نظام داخلي' }
    ]
  };
}

/* --------------------------------------------------------------------- fraud */

async function fraudData() {
  if (!(await isFlagEnabled('command.fraud_scan'))) {
    return { enabled: false, signals: [], note: 'فحص الاحتيال متوقف من مفاتيح الميزات.' };
  }
  const now = new Date();
  const d30 = new Date(now.getTime() - 30 * 86400_000);
  const d7 = new Date(now.getTime() - 7 * 86400_000);
  const h24 = new Date(now.getTime() - 86400_000);

  const [sharedIp, referral, payout, failed] = await Promise.all([
    prisma.$queryRaw<{ ip: string; users: number | bigint; events: number | bigint }[]>(Prisma.sql`
      SELECT "ipMasked" AS ip, count(DISTINCT "userId")::bigint AS users, count(*)::bigint AS events
      FROM "LoginEvent" WHERE "createdAt" >= ${d30} AND "ipMasked" IS NOT NULL
      GROUP BY 1 HAVING count(DISTINCT "userId") >= 3 ORDER BY users DESC LIMIT 20
    `).catch(() => []),
    prisma.$queryRaw<{ id: string; n: number | bigint }[]>(Prisma.sql`
      SELECT "referredById" AS id, count(*)::bigint AS n FROM "User"
      WHERE "referredById" IS NOT NULL AND "createdAt" >= ${d7}
      GROUP BY 1 HAVING count(*) >= 5 ORDER BY n DESC LIMIT 20
    `).catch(() => []),
    prisma.$queryRaw<{ userId: string; n: number | bigint; cents: number | bigint }[]>(Prisma.sql`
      SELECT "userId", count(*)::bigint AS n, SUM("amountCents")::bigint AS cents FROM "Payout"
      WHERE "requestedAt" >= ${d7}
      GROUP BY 1 HAVING count(*) >= 3 ORDER BY n DESC LIMIT 20
    `).catch(() => []),
    prisma.$queryRaw<{ userId: string; n: number | bigint }[]>(Prisma.sql`
      SELECT "userId", count(*)::bigint AS n FROM "LoginEvent"
      WHERE "ok" = false AND "createdAt" >= ${h24}
      GROUP BY 1 HAVING count(*) >= 10 ORDER BY n DESC LIMIT 20
    `).catch(() => [])
  ]);

  const ids = [
    ...referral.map((r) => r.id),
    ...payout.map((r) => r.userId),
    ...failed.map((r) => r.userId)
  ];
  const users = ids.length ? await prisma.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, username: true } }) : [];
  const nameOf = new Map(users.map((u) => [u.id, u.username]));

  const computed: { kind: FraudKind; subjectId: string; subjectLabel: string; count: number; detail: Record<string, string | number>; score: number }[] = [
    ...sharedIp.map((r) => ({
      kind: 'shared_ip' as FraudKind,
      subjectId: r.ip,
      subjectLabel: r.ip,
      count: Number(r.users),
      detail: { حسابات: Number(r.users), دخول: Number(r.events) },
      score: scoreSignal('shared_ip', Number(r.users))
    })),
    ...referral.map((r) => ({
      kind: 'referral_burst' as FraudKind,
      subjectId: r.id,
      subjectLabel: nameOf.get(r.id) ?? r.id.slice(0, 8),
      count: Number(r.n),
      detail: { 'تسجيلات الإحالة (7 أيام)': Number(r.n) },
      score: scoreSignal('referral_burst', Number(r.n))
    })),
    ...payout.map((r) => ({
      kind: 'payout_velocity' as FraudKind,
      subjectId: r.userId,
      subjectLabel: nameOf.get(r.userId) ?? r.userId.slice(0, 8),
      count: Number(r.n),
      detail: { 'طلبات (7 أيام)': Number(r.n), 'القيمة': money(Number(r.cents), 'EGP') },
      score: scoreSignal('payout_velocity', Number(r.n))
    })),
    ...failed.map((r) => ({
      kind: 'failed_logins' as FraudKind,
      subjectId: r.userId,
      subjectLabel: nameOf.get(r.userId) ?? r.userId.slice(0, 8),
      count: Number(r.n),
      detail: { 'محاولات فاشلة (24 ساعة)': Number(r.n) },
      score: scoreSignal('failed_logins', Number(r.n))
    }))
  ];

  const decisions = await prisma.fraudSignal.findMany({ select: { kind: true, subjectId: true, status: true } }).catch(() => []);
  const signals = withStatus(computed, decisions);
  return {
    enabled: true,
    signals,
    labels: FRAUD_KIND_LABELS,
    note: 'الإشارات محسوبة من سجلات حقيقية. القرار هنا (تأكيد/تجاهل) بيتسجّل، ومفيش أي حظر تلقائي.'
  };
}

/* ------------------------------------------------------------------- reports */

type ReportsData = {
  datasets: { key: string; ar: string; dimensions: { key: DimensionKey; label: string }[] }[];
  result: ReportResult | null;
  csv?: string;
  range?: { key: string; label: string };
};

async function reportsData(url: URL): Promise<ReportsData> {
  const datasetKey = url.searchParams.get('dataset');
  const dimension = url.searchParams.get('dimension') as DimensionKey | null;
  const range = parseRange(url.searchParams.get('range'));
  const base = {
    datasets: DATASETS.map((d) => ({ key: d.key, ar: d.ar, dimensions: d.dimensions.map((dim) => ({ key: dim, label: dimensionLabel(dim) })) }))
  };
  if (!datasetKey) return { ...base, result: null };
  const ds = datasetByKey(datasetKey);
  if (!ds) throw new ApiError(404, 'مجموعة بيانات غير معروفة', 'DATASET_NOT_FOUND');
  const dim: DimensionKey = dimension && ds.dimensions.includes(dimension) ? dimension : ds.dimensions[0]!;
  const result = await runReport(ds.key, range, dim);
  if (url.searchParams.get('download') === 'csv') {
    return { ...base, result, csv: toCsv(result.columns, result.rows) };
  }
  return { ...base, result, range: { key: range.key, label: range.label } };
}

/* ---------------------------------------------------------------------- GET */

export async function GET(req: Request, { params }: Ctx) {
  try {
    const actor = await requireStaff();
    const def = consoleByKey(params.console);
    if (!def) return fail(404, 'مركز غير معروف / Unknown console', 'NOT_FOUND');
    await requirePermission(actor, def.permission);
    const url = new URL(req.url);

    switch (def.key) {
      case 'roles':
        return ok(await rolesData());
      case 'flags':
        return ok(await flagsData());
      case 'backup':
        return ok(await backupData());
      case 'maintenance':
        return ok(await maintenanceData());
      case 'integrations':
        return ok(await integrationsData());
      case 'fraud':
        return ok(await fraudData());
      case 'reports': {
        const data = await reportsData(url);
        if (url.searchParams.get('download') === 'csv' && data.csv) {
          return new Response(`\uFEFF${data.csv}`, {
            headers: {
              'Content-Type': 'text/csv; charset=utf-8',
              'Content-Disposition': `attachment; filename="fortress-report-${url.searchParams.get('dataset')}-${parseRange(url.searchParams.get('range')).key}.csv"`,
              'Cache-Control': 'no-store'
            }
          });
        }
        const { csv: _csv, ...rest } = data;
        return ok(rest);
      }
      default:
        return fail(404, 'مركز غير معروف', 'NOT_FOUND');
    }
  } catch (e) {
    return handleError(e);
  }
}

/* --------------------------------------------------------------------- POST */

const rolesSchema = z.object({
  action: z.literal('update'),
  userId: z.string().min(1),
  department: z.string().min(1),
  permissions: z.array(z.string()).max(40),
  active: z.boolean().optional()
});

const flagsSchema = z.discriminatedUnion('scope', [
  z.object({ action: z.literal('set'), scope: z.literal('db'), key: z.string().min(1), enabled: z.boolean() }),
  z.object({ action: z.literal('set'), scope: z.literal('setting'), key: z.string().min(1), enabled: z.boolean(), confirm: z.boolean().optional() })
]);

const maintenanceSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('toggle'), enabled: z.boolean() }),
  z.object({ action: z.literal('schedule'), startsAt: z.string().min(1), endsAt: z.string().min(1), note: z.string().max(200).optional() }),
  z.object({ action: z.literal('cancel'), id: z.string().min(1) })
]);

const backupSchema = z.object({ action: z.literal('snapshot') });

const fraudSchema = z.object({
  action: z.enum(['dismiss', 'confirm', 'reopen']),
  kind: z.string().min(1),
  subjectId: z.string().min(1)
});

export async function POST(req: Request, { params }: Ctx) {
  try {
    const actor = await requireStaff();
    const def = consoleByKey(params.console);
    if (!def) return fail(404, 'مركز غير معروف / Unknown console', 'NOT_FOUND');
    await requirePermission(actor, def.writePermission);
    const body = await readJson<Record<string, unknown>>(req);

    switch (def.key) {
      case 'roles': {
        const input = rolesSchema.parse(body);
        const target = await prisma.staffMember.findUnique({ where: { userId: input.userId } });
        if (!target) return fail(404, 'الموظف غير موجود', 'NOT_FOUND');
        if (!(input.department in DEPARTMENTS)) return fail(422, 'قسم غير معروف', 'BAD_DEPARTMENT');
        const perms = input.permissions.filter((p): p is Permission => p in PERMISSIONS);
        // Nobody edits their own permissions: a wrong click must not be able to
        // lock the owner out of the panel he is standing in.
        if (input.userId === actor.id) return fail(403, 'مش مسموح تعدّل صلاحياتك بنفسك', 'SELF_EDIT');
        await prisma.staffMember.update({
          where: { userId: input.userId },
          data: { department: input.department, permissions: perms, ...(input.active === undefined ? {} : { active: input.active }) }
        });
        await audit({
          actorId: actor.id,
          action: 'STAFF_UPDATE',
          targetType: 'StaffMember',
          targetId: input.userId,
          metadata: { department: input.department, permissions: perms, active: input.active ?? null, source: 'command-center' }
        });
        return ok({ updated: true, permissions: perms });
      }

      case 'flags': {
        const input = flagsSchema.parse(body);
        if (input.scope === 'db') {
          const existing = await listFlags();
          if (!existing.some((f) => f.key === input.key)) return fail(422, 'مفتاح غير معروف', 'BAD_FLAG');
          await prisma.featureFlag.upsert({
            where: { key: input.key },
            create: { key: input.key, enabled: input.enabled, label: existing.find((f) => f.key === input.key)!.label, updatedBy: actor.id },
            update: { enabled: input.enabled, updatedBy: actor.id }
          });
          invalidateFlags();
          await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'FeatureFlag', targetId: input.key, metadata: { enabled: input.enabled, source: 'command-center' } });
          return ok({ updated: true });
        }
        const allowed = ['adsEnabled', 'gamesEnabled', 'uploadsEnabled', 'registrationOpen', 'casinoEnabled', 'payoutsEnabled'] as const;
        if (!(allowed as readonly string[]).includes(input.key)) return fail(422, 'إعداد غير معروف', 'BAD_SETTING');
        const sensitive = input.key === 'casinoEnabled' || input.key === 'payoutsEnabled';
        if (sensitive && !isRootActor(actor)) return fail(403, 'الإعداد ده للمالك فقط', 'ROOT_ONLY');
        if (sensitive && !input.confirm) return fail(428, 'الإعداد ده حساس — محتاج تأكيد صريح', 'CONFIRM_REQUIRED');
        await setSetting(input.key as 'adsEnabled', input.enabled, actor.id);
        await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'Setting', targetId: input.key, metadata: { enabled: input.enabled, source: 'command-center' } });
        return ok({ updated: true });
      }

      case 'backup': {
        backupSchema.parse(body);
        const counts = await tableCounts();
        const totalRows = counts.reduce((a, c) => a + Math.max(0, c.rows), 0);
        const snapshot = {
          generatedAt: new Date().toISOString(),
          kind: 'metadata',
          tables: counts,
          totalRows,
          note: 'لقطة وصفية: عدّادات كل جدول. مش نسخة كاملة من البيانات.'
        };
        const sizeBytes = Buffer.byteLength(JSON.stringify(snapshot), 'utf8');
        const run = await prisma.backupRun.create({
          data: { kind: 'metadata', status: 'COMPLETED', tables: counts.length, rows: totalRows, sizeBytes, note: 'لقطة وصفية من مركز النسخ', createdBy: actor.id }
        });
        await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'BackupRun', targetId: run.id, metadata: { tables: counts.length, rows: totalRows, source: 'command-center' } });
        return ok({ run: { ...run, createdAt: run.createdAt.toISOString() }, snapshot });
      }

      case 'maintenance': {
        const input = maintenanceSchema.parse(body);
        if (input.action === 'toggle') {
          if (!isRootActor(actor)) return fail(403, 'وضع الصيانة للمالك فقط', 'ROOT_ONLY');
          await setSetting('maintenanceMode', input.enabled, actor.id);
          await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'Setting', targetId: 'maintenanceMode', metadata: { enabled: input.enabled, source: 'command-center' } });
          return ok({ maintenanceMode: input.enabled });
        }
        if (input.action === 'schedule') {
          const startsAt = new Date(input.startsAt);
          const endsAt = new Date(input.endsAt);
          if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) return fail(422, 'تاريخ غير صالح', 'BAD_DATE');
          if (endsAt <= startsAt) return fail(422, 'النهاية لازم تكون بعد البداية', 'BAD_RANGE');
          const window = await prisma.maintenanceWindow.create({
            data: { startsAt, endsAt, scope: 'all', note: input.note ?? null, createdBy: actor.id }
          });
          await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'MaintenanceWindow', targetId: window.id, metadata: { startsAt: input.startsAt, endsAt: input.endsAt, source: 'command-center' } });
          return ok({ window: { ...window, startsAt: window.startsAt.toISOString(), endsAt: window.endsAt.toISOString() } });
        }
        const window = await prisma.maintenanceWindow.findUnique({ where: { id: input.id } });
        if (!window) return fail(404, 'النافذة غير موجودة', 'NOT_FOUND');
        if (window.startsAt <= new Date()) return fail(409, 'النافذة بدأت خلاص — مش ممكن تُلغى', 'ALREADY_STARTED');
        await prisma.maintenanceWindow.delete({ where: { id: input.id } });
        await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'MaintenanceWindow', targetId: input.id, metadata: { cancelled: true, source: 'command-center' } });
        return ok({ cancelled: true });
      }

      case 'fraud': {
        const input = fraudSchema.parse(body);
        const status = input.action === 'dismiss' ? 'DISMISSED' : input.action === 'confirm' ? 'CONFIRMED' : 'OPEN';
        const row = await prisma.fraudSignal.upsert({
          where: { kind_subjectId: { kind: input.kind, subjectId: input.subjectId } },
          create: { kind: input.kind, subjectId: input.subjectId, status, handledBy: actor.id, handledAt: new Date(), score: 0 },
          update: { status, handledBy: actor.id, handledAt: new Date() }
        });
        await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'FraudSignal', targetId: row.id, metadata: { kind: input.kind, status, source: 'command-center' } });
        return ok({ status });
      }

      default:
        return fail(405, 'العملية غير مدعومة على المركز ده', 'NOT_SUPPORTED');
    }
  } catch (e) {
    return handleError(e);
  }
}
