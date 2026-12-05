/**
 * System alerts derived from live numbers.
 *
 * Every alert is a threshold on a value the platform actually measured, and
 * carries that value in its detail line so the owner can see why it fired.
 * No alert exists without a measurement behind it.
 */
export type Severity = 'critical' | 'warning' | 'info';

export type SystemAlert = {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  href?: string;
};

export type AlertSnapshot = {
  payoutsWaiting: number;
  openTickets: number;
  openReports: number;
  drafts: number;
  failedLoginsHour: number;
  staffWithout2fa: number;
  backupAgeHours: number | null;
  dbLatencyMs: number;
  aiConfigured: boolean;
  maintenanceActive: boolean;
  pendingVerifications: number;
  pendingCampaigns: number;
};

export const ALERT_THRESHOLDS = {
  payoutsWaiting: 1,
  openTickets: 15,
  openReports: 10,
  drafts: 10,
  failedLoginsHour: 25,
  dbLatencyMs: 800,
  // The offsite dump runs daily, so a day and a half means one run was missed.
  backupAgeHours: 36,
  pendingVerifications: 10,
  pendingCampaigns: 5
} as const;

export function deriveAlerts(s: AlertSnapshot): SystemAlert[] {
  const t = ALERT_THRESHOLDS;
  const out: SystemAlert[] = [];

  if (s.payoutsWaiting >= t.payoutsWaiting) {
    out.push({
      id: 'payouts',
      severity: 'warning',
      title: 'طلبات سحب تنتظر المراجعة',
      detail: `${s.payoutsWaiting} طلب في انتظار قرارك — السحب يدوي بالكامل`,
      href: '/admin/payouts'
    });
  }
  if (s.staffWithout2fa > 0) {
    out.push({
      id: 'staff-2fa',
      severity: 'critical',
      title: 'حسابات موظفين بدون مصادقة ثنائية',
      detail: `${s.staffWithout2fa} حساب — الدخول للوحة محجوب لحد ما يفعّلوا 2FA`,
      href: '/admin/staff'
    });
  }
  if (s.dbLatencyMs >= t.dbLatencyMs) {
    out.push({
      id: 'db-latency',
      severity: 'critical',
      title: 'قاعدة البيانات بطيئة',
      detail: `زمن استجابة ${s.dbLatencyMs}ms (الحد ${t.dbLatencyMs}ms)`,
      href: '/admin/command/database'
    });
  }
  if (s.failedLoginsHour >= t.failedLoginsHour) {
    out.push({
      id: 'failed-logins',
      severity: 'warning',
      title: 'محاولات دخول فاشلة مرتفعة',
      detail: `${s.failedLoginsHour} محاولة في آخر ساعة (الحد ${t.failedLoginsHour})`,
      href: '/admin/command/security'
    });
  }
  if (s.backupAgeHours === null) {
    out.push({
      id: 'backup-none',
      severity: 'warning',
      title: 'لا يوجد نسخة احتياطية كاملة مسجّلة',
      detail: 'مفيش نسخة كاملة مسجّلة للقاعدة. اللقطة الوصفية من مركز النسخ مش نسخة، ومش بتعدّي هنا',
      href: '/admin/command/consoles/backup'
    });
  } else if (s.backupAgeHours >= t.backupAgeHours) {
    out.push({
      id: 'backup-old',
      severity: 'warning',
      title: 'آخر نسخة احتياطية قديمة',
      detail: `آخر نسخة منذ ${Math.round(s.backupAgeHours)} ساعة (الحد ${t.backupAgeHours})`,
      href: '/admin/command/consoles/backup'
    });
  }
  if (!s.aiConfigured) {
    out.push({
      id: 'ai-missing',
      severity: 'warning',
      title: 'الذكاء الاصطناعي غير مُعد',
      detail: 'مفيش مفتاح صالح — المساعد وتلخيص التذاكر هيقفوا',
      href: '/admin/ai'
    });
  }
  if (s.openTickets >= t.openTickets) {
    out.push({
      id: 'tickets',
      severity: 'warning',
      title: 'طابور الدعم مزدحم',
      detail: `${s.openTickets} تذكرة مفتوحة (الحد ${t.openTickets})`,
      href: '/admin/tickets'
    });
  }
  if (s.openReports >= t.openReports) {
    out.push({
      id: 'reports',
      severity: 'warning',
      title: 'بلاغات متراكمة',
      detail: `${s.openReports} بلاغ مفتوح (الحد ${t.openReports})`,
      href: '/admin/reports'
    });
  }
  if (s.drafts >= t.drafts) {
    out.push({
      id: 'drafts',
      severity: 'info',
      title: 'فيديوهات تنتظر المراجعة',
      detail: `${s.drafts} فيديو في قائمة المراجعة (الحد ${t.drafts})`,
      href: '/admin/videos'
    });
  }
  if (s.pendingVerifications >= t.pendingVerifications) {
    out.push({
      id: 'verifications',
      severity: 'info',
      title: 'طلبات توثيق متراكمة',
      detail: `${s.pendingVerifications} طلب (الحد ${t.pendingVerifications})`,
      href: '/admin/verifications'
    });
  }
  if (s.pendingCampaigns >= t.pendingCampaigns) {
    out.push({
      id: 'campaigns',
      severity: 'info',
      title: 'حملات تنتظر المراجعة',
      detail: `${s.pendingCampaigns} حملة (الحد ${t.pendingCampaigns})`,
      href: '/admin/campaigns'
    });
  }
  if (s.maintenanceActive) {
    out.push({
      id: 'maintenance',
      severity: 'info',
      title: 'وضع الصيانة مفعّل',
      detail: 'المستخدمون بيشوفوا لافتة الصيانة دلوقتي',
      href: '/admin/command/consoles/maintenance'
    });
  }

  const rank: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export function alertCounts(alerts: SystemAlert[]): Record<Severity, number> {
  return {
    critical: alerts.filter((a) => a.severity === 'critical').length,
    warning: alerts.filter((a) => a.severity === 'warning').length,
    info: alerts.filter((a) => a.severity === 'info').length
  };
}
