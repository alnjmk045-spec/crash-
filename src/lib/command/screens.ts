/**
 * FORTRESS COMMAND CENTER — screen registry.
 *
 * One entry per screen of directive §5. The registry is the single source of
 * truth for the URL slug, the Arabic/English title, the permission a screen
 * needs, and which group it sits in on the rail. The API route, the rail, the
 * print view and the tests all read from here, so a screen cannot exist in the
 * UI without a permission and a real collector behind it.
 */
import type { Permission } from '@/lib/rbac';

export type CommandScreenKey =
  | 'overview'
  | 'map'
  | 'live-users'
  | 'staff'
  | 'financial'
  | 'withdrawals'
  | 'games'
  | 'video'
  | 'ads'
  | 'security'
  | 'server'
  | 'database'
  | 'api'
  | 'ai'
  | 'health'
  | 'analytics'
  | 'events'
  | 'alerts'
  | 'performance'
  | 'quick-actions';

export type ScreenGroup = 'core' | 'monitors' | 'data' | 'system';

export type ScreenDef = {
  key: CommandScreenKey;
  ar: string;
  en: string;
  blurb: string;
  group: ScreenGroup;
  permission: Permission;
  /** SVG path for the rail icon (stroke icon, 24x24). */
  icon: string;
};

export const SCREEN_GROUP_LABELS: Record<ScreenGroup, string> = {
  core: 'الشاشات الأساسية',
  monitors: 'المراقبات',
  data: 'البيانات والتحليل',
  system: 'النظام'
};

const I = {
  gauge: 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm0 0 4-4M4.5 19a9 9 0 1 1 15 0',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0c2.5 2.4 4 5.6 4 9s-1.5 6.6-4 9m0-18c-2.5 2.4-4 5.6-4 9s1.5 6.6 4 9M3.5 9h17M3.5 15h17',
  pulse: 'M3 12h4l2.5-6 4 12 2.5-6h5',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm14 14v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  coins: 'M12 3v18M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  bank: 'M3 10 12 3l9 7M5 10v9m4-9v9m6-9v9m4-9v9M3 21h18',
  video: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 4v8l6-4-6-4Z',
  megaphone: 'M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1Zm12-5a6 6 0 0 1 0 12M17 4a10 10 0 0 1 0 16',
  shield: 'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z',
  server: 'M4 5h16v5H4V5Zm0 9h16v5H4v-5ZM8 7.5h.01M8 16.5h.01',
  db: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3Zm8 3v12c0 1.7-3.6 3-8 3s-8-1.3-8-3V6m16 6c0 1.7-3.6 3-8 3s-8-1.3-8-3',
  plug: 'M9 3v5m6-5v5M7 8h10v3a5 5 0 0 1-10 0V8Zm5 8v5',
  robot: 'M12 3v3M7 9h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm2 5h.01M15 14h.01M9 19v2m6-2v2',
  heart: 'M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9Z',
  chart: 'M4 20V10m5 10V4m5 16v-7m5 7V8',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  wave: 'M3 12h3l2-5 3 10 3-7 2 4h5',
  bolt: 'M13 2 4 14h6l-1 8 9-12h-6l1-8Z'
} as const;

export const COMMAND_SCREENS: ScreenDef[] = [
  { key: 'overview', ar: 'النظرة الحية', en: 'Live Overview', blurb: 'كل ما يحدث الآن على المنصة في شاشة واحدة', group: 'core', permission: 'users.read', icon: I.gauge },
  { key: 'map', ar: 'خريطة النشاط العالمية', en: 'Global Activity Map', blurb: 'من أين يدخل المستخدمون، من سجلات الدخول', group: 'core', permission: 'users.read', icon: I.globe },
  { key: 'live-users', ar: 'المستخدمون الآن', en: 'Live Users', blurb: 'من فاتح المنصة في آخر دقيقتين', group: 'core', permission: 'users.read', icon: I.pulse },
  { key: 'staff', ar: 'الموظفون المتصلون', en: 'Online Staff', blurb: 'الموظفون، الوردية، والتذاكر المفتوحة عليهم', group: 'core', permission: 'staff.daily.read', icon: I.users },

  { key: 'financial', ar: 'المراقب المالي', en: 'Financial Monitor', blurb: 'النقاط والأرباح والمحافظ — قراءة فقط', group: 'monitors', permission: 'earnings.read', icon: I.coins },
  { key: 'withdrawals', ar: 'مراقب السحب', en: 'Withdrawal Monitor', blurb: 'طلبات السحب وأعمارها وحالتها', group: 'monitors', permission: 'payouts.review', icon: I.bank },
  { key: 'games', ar: 'مراقب الألعاب', en: 'Game Monitor', blurb: 'الجولات والرهانات وهامش المنصة', group: 'monitors', permission: 'games.read', icon: I.video },
  { key: 'video', ar: 'مراقب الفيديو', en: 'Video Monitor', blurb: 'الرفع والمراجعة والمشاهدات المؤهلة', group: 'monitors', permission: 'videos.read', icon: I.video },
  { key: 'ads', ar: 'مراقب الإعلانات', en: 'Advertising Monitor', blurb: 'الظهور والنقرات والإيراد المحتسب', group: 'monitors', permission: 'ads.read', icon: I.megaphone },
  { key: 'security', ar: 'مراقب الأمان', en: 'Security Monitor', blurb: 'محاولات الدخول والجلسات والحسابات الموقوفة', group: 'monitors', permission: 'audit.read', icon: I.shield },

  { key: 'server', ar: 'مراقب الخادم', en: 'Server Monitor', blurb: 'ما تقيسه الدالة فعلاً: الذاكرة، التشغيل، المنطقة', group: 'system', permission: 'settings.read', icon: I.server },
  { key: 'database', ar: 'مراقب قاعدة البيانات', en: 'Database Monitor', blurb: 'الجداول وأحجامها وزمن الاستجابة', group: 'system', permission: 'settings.read', icon: I.db },
  { key: 'api', ar: 'مراقب الـ API', en: 'API Monitor', blurb: 'حدود المعدل والنداءات المسجّلة ومسارات المنصة', group: 'system', permission: 'settings.read', icon: I.plug },
  { key: 'ai', ar: 'مراقب الذكاء الاصطناعي', en: 'AI Monitor', blurb: 'المزوّد والموديل واختبار اتصال حقيقي', group: 'system', permission: 'settings.read', icon: I.robot },
  { key: 'health', ar: 'صحة النظام', en: 'System Health', blurb: 'كل تكامل: جاهز، ناقص إعداد، أو غير مسجّل', group: 'system', permission: 'settings.read', icon: I.heart },

  { key: 'analytics', ar: 'تحليلات فورية', en: 'Real-Time Analytics', blurb: 'أرقام حقيقية على المدى الزمني المختار', group: 'data', permission: 'users.read', icon: I.chart },
  { key: 'events', ar: 'تدفق الأحداث', en: 'Global Event Stream', blurb: 'كل حدث مسجّل بترتيب زمني واحد', group: 'data', permission: 'audit.read', icon: I.list },
  { key: 'alerts', ar: 'تنبيهات النظام', en: 'System Alerts', blurb: 'تنبيهات مشتقة من أرقام حقيقية وحدود واضحة', group: 'data', permission: 'users.read', icon: I.bell },
  { key: 'performance', ar: 'مخططات الأداء', en: 'Performance Graphs', blurb: 'سلاسل زمنية وزمن استجابة قاعدة البيانات', group: 'data', permission: 'users.read', icon: I.wave },
  { key: 'quick-actions', ar: 'إجراءات سريعة', en: 'Quick Actions', blurb: 'اختصارات لصفحات موجودة فعلاً، مع عدّاد حقيقي', group: 'data', permission: 'users.read', icon: I.bolt }
];

export const SCREEN_KEYS: CommandScreenKey[] = COMMAND_SCREENS.map((s) => s.key);

export function screenByKey(key: string | null | undefined): ScreenDef | undefined {
  return COMMAND_SCREENS.find((s) => s.key === key);
}

/** Screens a principal may open. Root sees everything. */
export function screensFor(permissions: string[] | undefined, isRoot: boolean): ScreenDef[] {
  if (isRoot) return COMMAND_SCREENS;
  const perms = new Set(permissions ?? []);
  return COMMAND_SCREENS.filter((s) => perms.has(s.permission));
}

/** Group screens for the rail, dropping groups that end up empty. */
export function groupedScreens(screens: ScreenDef[]): { group: ScreenGroup; label: string; items: ScreenDef[] }[] {
  const order: ScreenGroup[] = ['core', 'monitors', 'data', 'system'];
  return order
    .map((group) => ({ group, label: SCREEN_GROUP_LABELS[group], items: screens.filter((s) => s.group === group) }))
    .filter((g) => g.items.length > 0);
}

/** Apply a saved order, keeping any screen the saved order does not mention. */
export function applyOrder(screens: ScreenDef[], order: string[] | null | undefined): ScreenDef[] {
  if (!order || order.length === 0) return screens;
  const rank = new Map(order.map((key, i) => [key, i]));
  return [...screens].sort((a, b) => {
    const ra = rank.get(a.key) ?? Number.MAX_SAFE_INTEGER;
    const rb = rank.get(b.key) ?? Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    return screens.indexOf(a) - screens.indexOf(b);
  });
}

/** Validate a client-supplied order: known keys only, no duplicates. */
export function sanitizeOrder(input: unknown): CommandScreenKey[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: CommandScreenKey[] = [];
  for (const raw of input) {
    if (typeof raw !== 'string') continue;
    if (!SCREEN_KEYS.includes(raw as CommandScreenKey)) continue;
    if (seen.has(raw)) continue;
    seen.add(raw);
    out.push(raw as CommandScreenKey);
  }
  return out;
}
