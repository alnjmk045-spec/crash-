/** Shared admin icons and sidebar structure. Pure data, no logic. */
import { SPORTS_ENABLED } from '@/lib/feature-flags';
export const ICON = {
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm14 14v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  badge: 'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Zm-3 10 2 2 4-4',
  coins: 'M12 3v18M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  video: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 4v8l6-4-6-4Z',
  flag: 'M4 21V4h11l-1.5 4L15 12H4m0 0v9',
  megaphone: 'M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1Zm12-5a6 6 0 0 1 0 12M17 4a10 10 0 0 1 0 16',
  chart: 'M4 20V10m5 10V4m5 16v-7m5 7V8',
  card: 'M3 7h18v10H3V7Zm0 4h18M7 15h3',
  wallet: 'M3 7h18v12H3V7Zm0 0 3-3h12l3 3M16 13h2',
  bank: 'M3 10 12 3l9 7M5 10v9m4-9v9m6-9v9m4-9v9M3 21h18',
  send: 'M4 12 20 4l-6 16-3-6-7-2Z',
  robot: 'M12 3v3M7 9h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm2 5h.01M15 14h.01M9 19v2m6-2v2',
  ticket: 'M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2 2 2 0 0 0 0 4 2 2 0 0 1 0 4 2 2 0 0 1-2 2H5a2 2 0 0 1-2-2 2 2 0 0 0 0-4 2 2 0 0 1 0-4Zm9-2v12',
  shield: 'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  cog: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2-1.2L14.6 3h-4l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2 1.2l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z',
  download: 'M12 3v12m0 0 4-4m-4 4-4-4M5 21h14',
  pulse: 'M3 12h4l2.5-6 4 12 2.5-6h5'
} as const;

export type NavItem = { href: string; label: string; perm: string; icon: string };
export type NavGroup = { title: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    // What is happening right now, and the machines that watch it.
    title: 'نظرة عامة',
    items: [
      { href: '/admin', label: 'لوحة التحكم', perm: 'users.read', icon: ICON.chart },
      { href: '/admin/alerts', label: 'مركز التنبيهات', perm: 'users.read', icon: ICON.bell },
      { href: '/admin/command', label: 'مركز القيادة', perm: 'users.read', icon: ICON.pulse },
      { href: '/admin/command/consoles', label: 'الوحدات', perm: 'users.read', icon: ICON.pulse },
      { href: '/admin/oracle', label: 'ORACLE AI', perm: 'staff.daily', icon: ICON.robot },
      { href: '/admin/supervisor', label: 'لوحة المشرف', perm: 'supervisor.read', icon: ICON.shield },
      { href: '/admin/daily', label: 'التقارير اليومية', perm: 'staff.daily', icon: ICON.list },
      { href: '/admin/intelligence', label: 'التوصيات', perm: 'settings.read', icon: ICON.pulse }
    ]
  },
  {
    // Anyone who is not the owner: members, staff, and the queue of people
    // waiting on a decision about them.
    title: 'الأعضاء',
    items: [
      { href: '/admin/users', label: 'المستخدمون', perm: 'users.read', icon: ICON.users },
      { href: '/admin/verifications', label: 'توثيق الحسابات', perm: 'users.read', icon: ICON.badge },
      { href: '/admin/vip', label: 'عضوية VIP', perm: 'users.read', icon: ICON.badge },
      { href: '/admin/legends', label: 'الإنجازات (Legends)', perm: 'games.read', icon: ICON.badge },
      { href: '/admin/creators', label: 'صناع المحتوى', perm: 'creators.read', icon: ICON.users },
      { href: '/admin/tickets', label: 'تذاكر الدعم', perm: 'support.read', icon: ICON.ticket },
      { href: '/admin/tickets', label: 'التذاكر المحوّلة لقسمي', perm: 'dept', icon: ICON.ticket },
      { href: '/admin/support-ratings', label: 'تقييمات الدعم', perm: 'support.read', icon: ICON.badge },
      { href: '/admin/complaints', label: 'الشكاوى', perm: 'support.read', icon: ICON.ticket },
      { href: '/admin/reports', label: 'البلاغات', perm: 'reports.read', icon: ICON.flag },
      { href: '/admin/messages', label: 'بلاغات المحادثات', perm: 'reports.read', icon: ICON.flag },
      { href: '/admin/broadcast', label: 'إشعارات جماعية', perm: 'users.read', icon: ICON.send },
      { href: '/admin/staff', label: 'الموظفون', perm: 'staff.shifts', icon: ICON.shield },
      { href: '/admin/jobs', label: 'التوظيف', perm: 'hiring.manage', icon: ICON.users },
      { href: '/admin/roles', label: 'الأدوار', perm: 'staff.manage', icon: ICON.shield },
      { href: '/admin/permissions', label: 'مركز الصلاحيات', perm: 'staff.manage', icon: ICON.shield },
      { href: '/admin/notes', label: 'ملاحظات الإدارة', perm: 'users.read', icon: ICON.list }
    ]
  },
  {
    // Every riyal in and out, in one bucket, with the queues that move it at
    // the top. The pages that used to be reachable only by typing the URL are
    // in here now: wallets, transactions, withdrawals, partners, providers.
    title: 'المال',
    items: [
      { href: '/admin/money', label: 'كل المال', perm: 'settings.read', icon: ICON.coins },
      { href: '/admin/payouts', label: 'طلبات الصرف', perm: 'payouts.review', icon: ICON.bank },
      { href: '/admin/withdrawals', label: 'السحب (عرض)', perm: 'payouts.review', icon: ICON.bank },
      { href: '/admin/balance-requests', label: 'طلبات الرصيد', perm: 'balance.request', icon: ICON.coins },
      { href: '/admin/topups', label: 'شحن الرصيد', perm: 'settings.read', icon: ICON.coins },
      { href: '/admin/earnings', label: 'الأرباح', perm: 'earnings.read', icon: ICON.wallet },
      { href: '/admin/revenue', label: 'الإيرادات', perm: 'settings.read', icon: ICON.chart },
      { href: '/admin/wallets', label: 'أرصدة الأعضاء', perm: 'users.write', icon: ICON.wallet },
      { href: '/admin/balance', label: 'إضافة رصيد', perm: 'users.write', icon: ICON.coins },
      { href: '/admin/transactions', label: 'الحركات المالية', perm: 'settings.read', icon: ICON.list },
      { href: '/admin/orders', label: 'طلبات الاشتراك', perm: 'settings.read', icon: ICON.card },
      { href: '/admin/store', label: 'متجر الخدمات', perm: 'settings.read', icon: ICON.card },
      { href: '/admin/rewards', label: 'المكافآت', perm: 'settings.read', icon: ICON.coins },
      { href: '/admin/coupons', label: 'الكوبونات', perm: 'settings.read', icon: ICON.card },
      { href: '/admin/campaigns', label: 'الحملات', perm: 'ads.read', icon: ICON.megaphone },
      { href: '/admin/ad-requests', label: 'طلبات الإعلانات', perm: 'ads.read', icon: ICON.megaphone },
      { href: '/admin/promotions', label: 'ترويج', perm: 'settings.read', icon: ICON.megaphone },
      { href: '/admin/promotions-external', label: 'ترويج خارجي', perm: 'settings.read', icon: ICON.megaphone },
      { href: '/admin/offerwall', label: 'شبكات العروض', perm: 'settings.read', icon: ICON.megaphone },
      { href: '/admin/partners', label: 'الشركاء والعمولات', perm: 'settings.read', icon: ICON.users },
      { href: '/admin/providers', label: 'مزوّدو الدفع', perm: 'settings.read', icon: ICON.card }
    ]
  },
  {
    // Everything a member reads or plays.
    title: 'المحتوى',
    items: [
      { href: '/admin/videos', label: 'الفيديوهات', perm: 'videos.read', icon: ICON.video },
      { href: '/admin/moderation', label: 'مراجعة المحتوى', perm: 'videos.read', icon: ICON.shield },
      { href: '/admin/media', label: 'الوسائط والتخزين', perm: 'settings.read', icon: ICON.video },
      { href: '/admin/cms', label: 'محتوى الموقع (CMS)', perm: 'settings.read', icon: ICON.list },
      { href: '/admin/design', label: 'هوية المنصة', perm: 'settings.read', icon: ICON.cog },
      { href: '/admin/translations', label: 'الترجمة', perm: 'settings.read', icon: ICON.list },
      { href: '/admin/help', label: 'مركز المساعدة', perm: 'help.manage', icon: ICON.list },
      { href: '/admin/notifications', label: 'الإشعارات', perm: 'settings.read', icon: ICON.send },
      { href: '/admin/games', label: 'الألعاب والجولات', perm: 'games.read', icon: ICON.video },
      { href: '/admin/tasks', label: 'المهام', perm: 'games.read', icon: ICON.list },
      { href: '/admin/club', label: 'كازينو النادي', perm: 'games.read', icon: ICON.coins },
      ...(SPORTS_ENABLED
        ? [{ href: '/admin/sports', label: 'الرياضة', perm: 'games.read', icon: ICON.flag }]
        : []),
      { href: '/admin/offers', label: 'العروض', perm: 'games.read', icon: ICON.flag },
      { href: '/admin/polls', label: 'الاستطلاعات', perm: 'settings.read', icon: ICON.chart },
      { href: '/admin/contest', label: 'المسابقات', perm: 'settings.read', icon: ICON.badge }
    ]
  },
  {
    // The platform itself: settings, keys, and the machines that keep it up.
    title: 'النظام',
    items: [
      { href: '/admin/settings', label: 'إعدادات المنصة', perm: 'settings.read', icon: ICON.cog },
      { href: '/admin/config', label: 'الإعدادات العامة', perm: 'settings.read', icon: ICON.cog },
      { href: '/admin/flags', label: 'مفاتيح الميزات', perm: 'settings.read', icon: ICON.cog },
      { href: '/admin/ai', label: 'Fortress AI', perm: 'settings.read', icon: ICON.robot },
      { href: '/admin/autopilot', label: 'الطيار الآلي', perm: 'users.read', icon: ICON.robot },
      { href: '/admin/security', label: 'الأمان', perm: 'audit.read', icon: ICON.shield },
      { href: '/admin/fraud', label: 'مختبر الاحتيال', perm: 'audit.read', icon: ICON.flag },
      { href: '/admin/command/consoles/fraud', label: 'مركز الاحتيال', perm: 'security.manage', icon: ICON.shield },
      { href: '/admin/health', label: 'صحة النظام والتكاملات', perm: 'settings.read', icon: ICON.chart },
      { href: '/admin/diagnostics', label: 'تشخيص النظام', perm: 'settings.read', icon: ICON.list },
      { href: '/admin/database', label: 'قاعدة البيانات', perm: 'audit.read', icon: ICON.chart },
      { href: '/admin/backup', label: 'النسخ الاحتياطي', perm: 'settings.read', icon: ICON.download },
      { href: '/admin/maintenance', label: 'الصيانة', perm: 'settings.read', icon: ICON.cog },
      { href: '/admin/audit', label: 'سجل العمليات', perm: 'audit.read', icon: ICON.list },
      { href: '/admin/workflows', label: 'صندوق الموافقات', perm: 'settings.read', icon: ICON.list },
      { href: '/admin/experiments', label: 'التجارب', perm: 'settings.read', icon: ICON.chart },
      { href: '/admin/scheduled-reports', label: 'تقارير مجدولة', perm: 'audit.read', icon: ICON.chart },
      { href: '/admin/command/consoles/reports', label: 'باني التقارير', perm: 'settings.read', icon: ICON.chart },
      { href: '/admin/api', label: 'إدارة الـ API', perm: 'settings.read', icon: ICON.cog },
      { href: '/admin/integrations', label: 'التكاملات', perm: 'settings.read', icon: ICON.cog },
      { href: '/admin/app-update', label: 'تحديث التطبيق', perm: 'settings.read', icon: ICON.download }
    ]
  }
];
