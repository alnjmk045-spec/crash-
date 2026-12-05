import type { PerformanceAnalysis, ReportAnalysis, TaskPlan, TechnicalAnalysis } from './analyse';

/**
 * Turning an analysis into a file an admin actually keeps.
 *
 * The rule this file exists to hold: the export contains exactly the numbers
 * the screen computed, with the time it ran and the source each figure came
 * from. Nothing is estimated, rounded up, or filled in. A section that had no
 * data says so in words instead of leaving a blank the reader has to interpret.
 */

export type ExportLang = 'ar' | 'en';
export type ExportKind = 'reports' | 'performance' | 'technical' | 'tasks';

export type ExportRow = { section: string; item: string; value: string; source: string };

export type AnalysisExport = {
  filename: string;
  mime: string;
  body: string;
  rows: number;
};

type Labels = {
  report: string;
  generatedAt: string;
  window: string;
  generatedBy: string;
  sources: string;
  noData: string;
  days: string;
  sectionReports: string;
  sectionPerformance: string;
  sectionTechnical: string;
  sectionTasks: string;
  total: string;
  open: string;
  oldestOpen: string;
  topReason: string;
  status: string;
  reason: string;
  perDay: string;
  findings: string;
  staff: string;
  department: string;
  openTickets: string;
  resolved7d: string;
  rating: string;
  attendedToday: string;
  reportedToday: string;
  unassigned: string;
  aiConfigured: string;
  databaseReachable: string;
  providerErrors: string;
  telegramFailures: string;
  level: string;
  fix: string;
  suggestions: string;
  suggestedOwner: string;
  none: string;
  note: string;
  modelParagraph: string;
  findingsLanguage: string;
  arabic: string;
  yes: string;
  no: string;
};

const AR: Labels = {
  report: 'تقرير ORACLE',
  generatedAt: 'وقت التشغيل',
  window: 'المدة',
  generatedBy: 'شغّله',
  sources: 'المصادر',
  noData: 'مفيش بيانات في المدة دي',
  days: 'يوم',
  sectionReports: 'البلاغات',
  sectionPerformance: 'الأداء',
  sectionTechnical: 'الفحص التقني',
  sectionTasks: 'توزيع المهام',
  total: 'إجمالي البلاغات',
  open: 'مفتوحة',
  oldestOpen: 'أقدم بلاغ مفتوح (ساعة)',
  topReason: 'أكتر سبب',
  status: 'الحالة',
  reason: 'السبب',
  perDay: 'بلاغات يوم',
  findings: 'ملاحظات',
  staff: 'الموظف',
  department: 'القسم',
  openTickets: 'تذاكر مفتوحة',
  resolved7d: 'اتحلّت',
  rating: 'التقييم',
  attendedToday: 'حضور النهارده',
  reportedToday: 'تقرير النهارده',
  unassigned: 'تذاكر بدون مسؤول',
  aiConfigured: 'مزوّد الذكاء الاصطناعي مُعد',
  databaseReachable: 'قاعدة البيانات متاحة',
  providerErrors: 'أخطاء مزودي الخدمة (24 ساعة)',
  telegramFailures: 'فشل تيليجرام (24 ساعة)',
  level: 'المستوى',
  fix: 'الإصلاح المقترح',
  suggestions: 'اقتراحات التوزيع',
  suggestedOwner: 'الموظف المقترح',
  none: 'مفيش',
  note: 'ملاحظة',
  modelParagraph: 'الفقرة اللي كتبها النموذج مش جزء من التقرير: الملف فيه الأرقام المحسوبة بس.',
  findingsLanguage: 'لغة ملاحظات التحليل',
  arabic: 'عربي',
  yes: 'أيوه',
  no: 'لأ'
};

const EN: Labels = {
  report: 'ORACLE report',
  generatedAt: 'Run at',
  window: 'Window',
  generatedBy: 'Run by',
  sources: 'Sources',
  noData: 'No data in this window',
  days: 'days',
  sectionReports: 'Reports',
  sectionPerformance: 'Performance',
  sectionTechnical: 'Technical check',
  sectionTasks: 'Task distribution',
  total: 'Total reports',
  open: 'Open',
  oldestOpen: 'Oldest open report (hours)',
  topReason: 'Top reason',
  status: 'Status',
  reason: 'Reason',
  perDay: 'Reports per day',
  findings: 'Findings',
  staff: 'Staff',
  department: 'Department',
  openTickets: 'Open tickets',
  resolved7d: 'Resolved',
  rating: 'Rating',
  attendedToday: 'Attended today',
  reportedToday: 'Reported today',
  unassigned: 'Unassigned tickets',
  aiConfigured: 'AI provider configured',
  databaseReachable: 'Database reachable',
  providerErrors: 'Provider errors (24h)',
  telegramFailures: 'Telegram failures (24h)',
  level: 'Level',
  fix: 'Suggested fix',
  suggestions: 'Distribution suggestions',
  suggestedOwner: 'Suggested owner',
  none: 'none',
  note: 'Note',
  modelParagraph: 'The paragraph a model wrote is not part of this report: the file holds computed figures only.',
  findingsLanguage: 'Language of the findings lines',
  arabic: 'Arabic',
  yes: 'yes',
  no: 'no'
};

/** Where each figure comes from, so the file names its sources. */
const SOURCES: Record<ExportKind, { ar: string; en: string }> = {
  reports: { ar: 'جدول Report', en: 'Report table' },
  performance: {
    ar: 'جداول SupportTicket و StaffMember و StaffRating و StaffReport و StaffAttendance',
    en: 'SupportTicket, StaffMember, StaffRating, StaffReport, StaffAttendance tables'
  },
  technical: {
    ar: 'قاعدة البيانات و ProviderLog و TelegramSendLog وإعداد مزوّد الذكاء الاصطناعي',
    en: 'Database, ProviderLog, TelegramSendLog, AI provider setting'
  },
  tasks: { ar: 'جدولا SupportTicket و StaffMember', en: 'SupportTicket and StaffMember tables' }
};

export const EXPORT_KINDS: ExportKind[] = ['reports', 'performance', 'technical', 'tasks'];

function cell(value: string): string {
  const s = String(value ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function cairoStamp(iso: string): string {
  // Cairo is UTC+2 all year. Formatted here rather than with Intl so the file
  // reads the same on every machine that runs it.
  const d = new Date(new Date(iso).getTime() + 2 * 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export function exportFilename(kind: ExportKind, iso: string): string {
  return `oracle-${kind}-${cairoStamp(iso).replace(/[: ]/g, '-')}.csv`;
}

function reportsRows(data: ReportAnalysis, L: Labels, S: string): ExportRow[] {
  const sec = L.sectionReports;
  const rows: ExportRow[] = [];
  rows.push({ section: sec, item: L.total, value: String(data.total), source: S });
  if (data.total === 0) {
    rows.push({ section: sec, item: L.noData, value: '0', source: S });
  }
  for (const s of data.byStatus) rows.push({ section: sec, item: `${L.status}: ${s.status}`, value: String(s.count), source: S });
  for (const r of data.topReasons) rows.push({ section: sec, item: `${L.reason}: ${r.reason}`, value: String(r.count), source: S });
  if (data.oldestOpen) {
    rows.push({ section: sec, item: L.oldestOpen, value: String(data.oldestOpen.ageHours), source: `${S} (${data.oldestOpen.reason})` });
  }
  for (const d of data.perDay) rows.push({ section: sec, item: `${L.perDay} ${d.day}`, value: String(d.count), source: S });
  for (const f of data.findings) rows.push({ section: sec, item: L.findings, value: f, source: S });
  return rows;
}

function performanceRows(data: PerformanceAnalysis, L: Labels, S: string): ExportRow[] {
  const sec = L.sectionPerformance;
  const rows: ExportRow[] = [
    { section: sec, item: L.openTickets, value: String(data.totals.openTickets), source: S },
    { section: sec, item: L.unassigned, value: String(data.totals.unassigned), source: S },
    { section: sec, item: L.resolved7d, value: String(data.totals.resolved7d), source: S },
    { section: sec, item: L.attendedToday, value: String(data.totals.checkedInToday), source: S },
    { section: sec, item: L.reportedToday, value: String(data.totals.reportedToday), source: S }
  ];
  if (data.staff.length === 0) rows.push({ section: sec, item: L.noData, value: '0', source: S });
  for (const s of data.staff) {
    rows.push({
      section: `${sec} / ${s.username}`,
      item: `${L.department}: ${s.department} | ${L.openTickets}: ${s.openTickets} | ${L.resolved7d}: ${s.resolved7d} | ${L.rating}: ${
        s.averageRating === null ? L.none : s.averageRating.toFixed(1)
      } | ${L.attendedToday}: ${s.checkedInToday ? L.yes : L.no} | ${L.reportedToday}: ${s.reportedToday ? L.yes : L.no}`,
      value: String(s.openTickets),
      source: S
    });
  }
  for (const f of data.findings) rows.push({ section: sec, item: L.findings, value: f, source: S });
  return rows;
}

function technicalRows(data: TechnicalAnalysis, L: Labels, S: string): ExportRow[] {
  const sec = L.sectionTechnical;
  const rows: ExportRow[] = [
    { section: sec, item: L.databaseReachable, value: data.databaseReachable ? L.yes : L.no, source: S },
    { section: sec, item: L.aiConfigured, value: data.aiConfigured ? L.yes : L.no, source: S },
    { section: sec, item: L.providerErrors, value: String(data.providerErrors24h), source: S },
    { section: sec, item: L.telegramFailures, value: String(data.telegramFailures24h), source: S }
  ];
  if (data.findings.length === 0) rows.push({ section: sec, item: L.noData, value: '0', source: S });
  for (const f of data.findings) {
    rows.push({
      section: sec,
      item: `${L.level}: ${f.level} | ${f.title} | ${f.detail} | ${L.fix}: ${f.fix}`,
      value: f.level,
      source: S
    });
  }
  return rows;
}

function tasksRows(data: TaskPlan, L: Labels, S: string): ExportRow[] {
  const sec = L.sectionTasks;
  const rows: ExportRow[] = [{ section: sec, item: L.unassigned, value: String(data.unassigned), source: S }];
  for (const d of data.byDepartment) rows.push({ section: sec, item: `${L.department}: ${d.department}`, value: String(d.count), source: S });
  if (data.suggestions.length === 0) rows.push({ section: sec, item: L.noData, value: '0', source: S });
  for (const s of data.suggestions) {
    rows.push({
      section: `${sec} / ${s.department}`,
      item: `${L.suggestedOwner}: ${s.suggestedOwner ? `${s.suggestedOwner} (${s.ownerOpenLoad})` : L.none} | ${s.reason}`,
      value: String(s.openTickets),
      source: S
    });
  }
  rows.push({ section: sec, item: L.note, value: data.note, source: S });
  return rows;
}

export function buildAnalysisExport(args: {
  kind: ExportKind;
  data: ReportAnalysis | PerformanceAnalysis | TechnicalAnalysis | TaskPlan;
  lang: ExportLang;
  generatedAt: string;
  generatedBy?: string | null;
}): AnalysisExport {
  const L = args.lang === 'en' ? EN : AR;
  const S = args.lang === 'en' ? SOURCES[args.kind].en : SOURCES[args.kind].ar;
  const windowDays =
    'window' in args.data && typeof args.data.window === 'number' ? `${args.data.window} ${L.days}` : '';

  const rows: ExportRow[] = [
    { section: L.report, item: L.generatedAt, value: cairoStamp(args.generatedAt), source: '' },
    { section: L.report, item: L.window, value: windowDays || '—', source: '' },
    { section: L.report, item: L.generatedBy, value: args.generatedBy || '—', source: '' },
    { section: L.report, item: L.sources, value: S, source: '' },
    // The finding sentences are computed by the platform in Arabic. Saying so
    // keeps an English reader from reading a half-English file as a mistake.
    { section: L.report, item: L.findingsLanguage, value: L.arabic, source: '' }
  ];

  if (args.kind === 'reports') rows.push(...reportsRows(args.data as ReportAnalysis, L, S));
  if (args.kind === 'performance') rows.push(...performanceRows(args.data as PerformanceAnalysis, L, S));
  if (args.kind === 'technical') rows.push(...technicalRows(args.data as TechnicalAnalysis, L, S));
  if (args.kind === 'tasks') rows.push(...tasksRows(args.data as TaskPlan, L, S));

  rows.push({ section: L.report, item: L.note, value: L.modelParagraph, source: '' });

  const header = args.lang === 'en' ? ['Section', 'Item', 'Value', 'Source'] : ['القسم', 'البند', 'القيمة', 'المصدر'];
  const lines = [header.map(cell).join(',')];
  for (const r of rows) lines.push([r.section, r.item, r.value, r.source].map(cell).join(','));

  return {
    // The BOM is what makes Excel read Arabic correctly on a Windows machine.
    body: `\uFEFF${lines.join('\r\n')}\r\n`,
    filename: exportFilename(args.kind, args.generatedAt),
    mime: 'text/csv; charset=utf-8',
    rows: rows.length
  };
}
