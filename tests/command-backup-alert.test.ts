import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { deriveAlerts, ALERT_THRESHOLDS, type AlertSnapshot } from '@/lib/command/alerts';

const read = (p: string) => readFileSync(p, 'utf8');

const base: AlertSnapshot = {
  payoutsWaiting: 0,
  openTickets: 0,
  openReports: 0,
  drafts: 0,
  failedLoginsHour: 0,
  staffWithout2fa: 0,
  backupAgeHours: 10,
  dbLatencyMs: 40,
  aiConfigured: true,
  maintenanceActive: false,
  pendingVerifications: 0,
  pendingCampaigns: 0
};

describe('backup alert', () => {
  it('stays quiet when a dump ran inside the daily cadence', () => {
    expect(deriveAlerts({ ...base, backupAgeHours: 10 }).find((a) => a.id.startsWith('backup'))).toBeUndefined();
  });

  it('warns once a daily dump has been missed', () => {
    expect(ALERT_THRESHOLDS.backupAgeHours).toBe(36);
    const a = deriveAlerts({ ...base, backupAgeHours: 40 }).find((x) => x.id === 'backup-old');
    expect(a?.severity).toBe('warning');
  });

  it('warns when nothing full was ever recorded', () => {
    const a = deriveAlerts({ ...base, backupAgeHours: null }).find((x) => x.id === 'backup-none');
    expect(a).toBeTruthy();
    expect(a?.detail).toMatch(/اللقطة الوصفية من مركز النسخ مش نسخة/);
  });

  it('measures only full dumps, so a metadata snapshot cannot mask a missing one', () => {
    const collect = read('src/lib/command/collect.ts');
    expect(collect.match(/where: \{ kind: 'full' \}/g)?.length).toBe(2);
  });

  it('has the dump script record a full run', () => {
    const recorder = read('scripts/record-backup.sh');
    expect(recorder).toMatch(/INSERT INTO "BackupRun"/);
    expect(recorder).toMatch(/'full'/);
    expect(recorder).toMatch(/ON_ERROR_STOP=1/);
  });
});
