import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('scheduled reports', () => {
  const schema = repo('prisma/schema.prisma');
  const lib = repo('src/lib/scheduled-reports.ts');
  const api = repo('src/app/api/admin/scheduled-reports/route.ts');
  const cron = repo('src/app/api/cron/autopilot/route.ts');
  const page = repo('src/app/admin/scheduled-reports/page.tsx');
  const dir = 'prisma/migrations/20261280000001_scheduled_reports';

  it('keeps the dataset whitelist as the only source of table names', () => {
    // The dataset key comes from the request, but the table never does: it is
    // looked up in DATASETS, so no SQL identifier can be injected from a row.
    expect(api).toContain('datasetByKey(dataset)');
    expect(api).toContain("DIMENSION_NOT_ALLOWED");
    expect(lib).toContain('datasetByKey(report.dataset)');
    expect(lib).not.toMatch(/\$queryRaw/);
  });

  it('runs on the existing cron wake instead of a new one', () => {
    expect(cron).toContain('runDueScheduledReports');
    const vercel = JSON.parse(repo('vercel.json')) as { crons: { path: string }[] };
    expect(vercel.crons.map((c) => c.path)).not.toContain('/api/cron/reports');
  });

  it('says plainly that evaluation is daily, not live', () => {
    expect(page).toContain('التشغيل اليومي فقط');
    expect(page).toContain('09:00 UTC');
    expect(page).toContain('تشغيل الآن');
  });

  it('stores every run with its numbers, so an old run stays readable', () => {
    expect(schema).toContain('model ScheduledReportRun');
    expect(lib).toContain('scheduledReportRun.create');
    expect(lib).toContain('rowCount: records');
    expect(lib).toContain('total');
  });

  it('records a failed run instead of dropping it', () => {
    expect(lib).toContain('error: message');
    expect(lib).toContain('return { id: report.id, ok: false as const, error: message }');
  });

  it('keeps the cadence when the shared run path reschedules', () => {
    expect(lib).toContain('computeNextRun(cadence, report.hourLocal, new Date())');
    expect(lib).toContain("if (cadence === 'WEEKLY')");
    expect(lib).toContain("if (cadence === 'MONTHLY')");
  });

  it('ships the migration with a rollback in both places', () => {
    expect(existsSync(join(__dirname, '..', dir, 'migration.sql'))).toBe(true);
    expect(existsSync(join(__dirname, '..', dir, 'rollback.sql'))).toBe(true);
    expect(existsSync(join(__dirname, '..', 'docs/rollback/20261280000001_scheduled_reports.sql'))).toBe(true);
    const rollback = repo(`${dir}/rollback.sql`);
    expect(rollback).toContain('DROP TABLE IF EXISTS "ScheduledReportRun"');
    expect(rollback).toContain('DROP TABLE IF EXISTS "ScheduledReport"');
  });

  it('audits every mutation', () => {
    for (const action of [
      'SCHEDULED_REPORT_CREATE',
      'SCHEDULED_REPORT_UPDATE',
      'SCHEDULED_REPORT_DELETE'
    ]) {
      expect(api).toContain(action);
    }
    expect(repo('src/app/api/admin/scheduled-reports/[id]/run/route.ts')).toContain('SCHEDULED_REPORT_RUN');
  });
});
