import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { buildAnalysisExport, exportFilename, EXPORT_KINDS } from '@/lib/oracle/export';
import type { PerformanceAnalysis, ReportAnalysis, TaskPlan, TechnicalAnalysis } from '@/lib/oracle/analyse';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');
const RUN_AT = '2026-12-05T08:52:00.000Z'; // 10:52 in Cairo

const reports: ReportAnalysis = {
  window: 14,
  total: 7,
  byStatus: [
    { status: 'OPEN', count: 3 },
    { status: 'RESOLVED', count: 4 }
  ],
  byTarget: [{ target: 'POST', count: 7 }],
  topReasons: [{ reason: 'spam, repeated', count: 4 }],
  oldestOpen: { id: 'r1', reason: 'spam', createdAt: '2026-12-03T07:00:00.000Z', ageHours: 51 },
  perDay: [{ day: '2026-12-04', count: 2 }],
  findings: ['3 بلاغات مفتوحة'],
  live: true
};

const performance: PerformanceAnalysis = {
  window: 7,
  staff: [
    {
      userId: 'u1',
      username: 'sara',
      department: 'SUPPORT',
      openTickets: 4,
      resolved7d: 9,
      averageRating: 4.5,
      ratings: 6,
      reportedToday: true,
      checkedInToday: false
    }
  ],
  totals: { openTickets: 4, resolved7d: 9, unassigned: 1, reportedToday: 1, checkedInToday: 0 },
  findings: []
};

const technical: TechnicalAnalysis = {
  findings: [{ level: 'warn', title: 'مزوّد الذكاء الاصطناعي', detail: 'مفيش مفتاح', fix: 'ضيف المفتاح' }],
  providerErrors24h: 2,
  telegramFailures24h: 0,
  databaseReachable: true,
  aiConfigured: false,
  generatedAt: RUN_AT
};

const tasks: TaskPlan = {
  unassigned: 3,
  byDepartment: [{ department: 'SUPPORT', count: 3 }],
  suggestions: [{ department: 'SUPPORT', openTickets: 3, suggestedOwner: null, ownerOpenLoad: 0, reason: 'مفيش موظف متاح' }],
  note: 'اقتراح فقط، مفيش إسناد تلقائي.'
};

describe('ORACLE analysis export', () => {
  it('writes a real CSV with a BOM so Excel reads Arabic', () => {
    const file = buildAnalysisExport({ kind: 'reports', data: reports, lang: 'ar', generatedAt: RUN_AT, generatedBy: 'kareem' });
    expect(file.body.startsWith('\uFEFF')).toBe(true);
    expect(file.body).toContain('\r\n');
    expect(file.mime).toContain('text/csv');
    expect(file.body.split('\r\n')[0]).toContain('القسم');
  });

  it('carries the run time, the window and who ran it', () => {
    const file = buildAnalysisExport({ kind: 'reports', data: reports, lang: 'en', generatedAt: RUN_AT, generatedBy: 'kareem' });
    expect(file.body).toContain('2026-12-05 10:52');
    expect(file.body).toContain('14 days');
    expect(file.body).toContain('kareem');
  });

  it('names the source of the figures', () => {
    const ar = buildAnalysisExport({ kind: 'reports', data: reports, lang: 'ar', generatedAt: RUN_AT });
    const en = buildAnalysisExport({ kind: 'performance', data: performance, lang: 'en', generatedAt: RUN_AT });
    expect(ar.body).toContain('جدول Report');
    expect(en.body).toContain('SupportTicket, StaffMember');
  });

  it('contains only numbers the analysis computed', () => {
    const file = buildAnalysisExport({ kind: 'reports', data: reports, lang: 'en', generatedAt: RUN_AT });
    // Every numeric value in the file must be one the fixture produced.
    const allowed = new Set(['14', '7', '3', '4', '51', '2', '0', '2026', '12', '05', '10', '52']);
    const values = file.body
      .split('\r\n')
      .slice(1)
      .filter(Boolean)
      .map((line) => line.split(',')[2]?.replace(/"/g, '') ?? '');
    for (const v of values) {
      for (const token of v.match(/\d+/g) ?? []) expect(allowed.has(token), `unexpected figure ${token} in "${v}"`).toBe(true);
    }
  });

  it('says a section had no data instead of leaving it blank', () => {
    const empty: ReportAnalysis = {
      window: 14,
      total: 0,
      byStatus: [],
      byTarget: [],
      topReasons: [],
      oldestOpen: null,
      perDay: [],
      findings: [],
      live: true
    };
    const file = buildAnalysisExport({ kind: 'reports', data: empty, lang: 'en', generatedAt: RUN_AT });
    expect(file.body).toContain('No data in this window');
    const perf = buildAnalysisExport({ kind: 'performance', data: { ...performance, staff: [], findings: [] }, lang: 'ar', generatedAt: RUN_AT });
    expect(perf.body).toContain('مفيش بيانات في المدة دي');
  });

  it('escapes commas and quotes so the file stays one row per figure', () => {
    const file = buildAnalysisExport({ kind: 'reports', data: reports, lang: 'en', generatedAt: RUN_AT });
    expect(file.body).toContain('"Reason: spam, repeated"');
  });

  it('writes booleans and missing owners in words, not codes', () => {
    const tech = buildAnalysisExport({ kind: 'technical', data: technical, lang: 'en', generatedAt: RUN_AT });
    expect(tech.body).toContain('yes');
    expect(tech.body).toContain('no');
    const taskFile = buildAnalysisExport({ kind: 'tasks', data: tasks, lang: 'en', generatedAt: RUN_AT });
    expect(taskFile.body).toContain('none');
    expect(taskFile.body).toContain('SUPPORT');
  });

  it('names the language of the findings lines inside an English export', () => {
    const en = buildAnalysisExport({ kind: 'reports', data: reports, lang: 'en', generatedAt: RUN_AT });
    expect(en.body).toContain('Language of the findings lines');
    expect(en.body).toContain('Arabic');
    const ar = buildAnalysisExport({ kind: 'reports', data: reports, lang: 'ar', generatedAt: RUN_AT });
    expect(ar.body).toContain('لغة ملاحظات التحليل');
  });

  it('states that the model paragraph is not part of the file', () => {
    const file = buildAnalysisExport({ kind: 'tasks', data: tasks, lang: 'en', generatedAt: RUN_AT });
    expect(file.body).toContain('computed figures only');
  });

  it('names the file after the kind and the run time', () => {
    expect(exportFilename('performance', RUN_AT)).toBe('oracle-performance-2026-12-05-10-52.csv');
    for (const kind of EXPORT_KINDS) expect(exportFilename(kind, RUN_AT)).toContain(`oracle-${kind}-`);
  });
});

describe('ORACLE knowledge archive', () => {
  it('lets an entry be archived and restored through the status field only', () => {
    const route = read('src/app/api/oracle/knowledge/[id]/route.ts');
    expect(route).toContain("'ARCHIVED'");
    expect(route).toContain("z.enum(['PUBLISHED', 'DRAFT', 'ARCHIVED'])");
  });

  it('keeps archived entries out of the assistant unless a writer asks for them', () => {
    const route = read('src/app/api/oracle/knowledge/route.ts');
    expect(route).toContain("includeHidden ? {} : { status: 'PUBLISHED' }");
    expect(route).toContain('includeArchived');
  });

  it('never lets the page edit an entry that comes from code or the help centre', () => {
    const page = read('src/app/admin/oracle/knowledge/page.tsx');
    expect(page).toContain("const editable = r.source === 'manual'");
    expect(page).toContain('بيتعدّل من مصدره');
  });
});
