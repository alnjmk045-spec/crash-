import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { COMMAND_SCREENS, SCREEN_KEYS, applyOrder, groupedScreens, sanitizeOrder, screenByKey, screensFor } from '@/lib/command/screens';
import { DEFAULT_RANGE, RANGE_OPTIONS, cairoDayStart, cairoOffsetMinutes, isRangeKey, parseRange } from '@/lib/command/range';
import { CSV_BOM, csvEscape, exportFilename, toCsv } from '@/lib/command/csv';
import { ALERT_THRESHOLDS, alertCounts, deriveAlerts, type AlertSnapshot } from '@/lib/command/alerts';
import { scoreSignal, severityOf, withStatus } from '@/lib/command/fraud';
import { PERMISSIONS } from '@/lib/rbac';
import { CONSOLES, consoleByKey } from '@/lib/command/consoles';
import { DATASETS, datasetByKey, dimensionLabel } from '@/lib/command/reports';
import { FLAG_DEFS } from '@/lib/command/flags';
import { n, money, pct, ago, cairoTime, blankPayload } from '@/lib/command/types';
import { COLLECT_TIMEOUT_MS, collectScreen } from '@/lib/command/collect';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

describe('command center screens', () => {
  it('has exactly the 20 screens of directive section 5', () => {
    expect(COMMAND_SCREENS).toHaveLength(20);
    expect(new Set(SCREEN_KEYS).size).toBe(20);
  });

  it('gives every screen a real permission from the catalogue', () => {
    for (const screen of COMMAND_SCREENS) {
      expect(Object.keys(PERMISSIONS)).toContain(screen.permission);
      expect(screen.ar.length).toBeGreaterThan(2);
      expect(screen.en.length).toBeGreaterThan(2);
      expect(screen.icon.startsWith('M')).toBe(true);
    }
  });

  it('has a collector behind every screen', () => {
    const source = read('src/lib/command/collect.ts');
    const registry = source.slice(source.indexOf('export const COLLECTORS'));
    for (const screen of COMMAND_SCREENS) {
      // Shorthand (`overview,`) and quoted (`'live-users': liveUsers`) both count.
      expect(registry).toContain(screen.key);
    }
    expect(registry).toContain('overview');
  });

  it('resolves screens by key and filters them by permission', () => {
    expect(screenByKey('overview')?.key).toBe('overview');
    expect(screenByKey('nope')).toBeUndefined();
    expect(screensFor([], true)).toHaveLength(20);
    const limited = screensFor(['users.read'], false);
    expect(limited.length).toBeGreaterThan(0);
    expect(limited.every((s) => s.permission === 'users.read')).toBe(true);
    expect(screensFor([], false)).toHaveLength(0);
  });

  it('groups screens without empty groups', () => {
    const groups = groupedScreens(COMMAND_SCREENS);
    expect(groups.length).toBeGreaterThan(1);
    expect(groups.every((g) => g.items.length > 0)).toBe(true);
  });

  it('keeps a saved order and appends screens it does not mention', () => {
    const ordered = applyOrder(COMMAND_SCREENS, ['alerts', 'overview']);
    expect(ordered[0]?.key).toBe('alerts');
    expect(ordered[1]?.key).toBe('overview');
    expect(ordered).toHaveLength(20);
    expect(applyOrder(COMMAND_SCREENS, []).map((s) => s.key)).toEqual(SCREEN_KEYS);
  });

  it('sanitizes a client-supplied order', () => {
    expect(sanitizeOrder(['overview', 'overview', 'nope', 5, 'map'])).toEqual(['overview', 'map']);
    expect(sanitizeOrder('overview')).toEqual([]);
    expect(sanitizeOrder(null)).toEqual([]);
  });

  it('never invents numbers: no Math.random in the command center code', () => {
    const files = [
      'src/lib/command/collect.ts',
      'src/lib/command/alerts.ts',
      'src/lib/command/reports.ts',
      'src/lib/command/fraud.ts',
      'src/components/admin/command/ui.tsx',
      'src/app/api/admin/command/[screen]/route.ts'
    ];
    for (const file of files) {
      const source = read(file);
      expect(source.includes('Math.random')).toBe(false);
      expect(source.includes('faker')).toBe(false);
    }
  });
});

describe('time ranges', () => {
  const now = new Date('2026-12-05T12:00:00Z');

  it('defaults to 24h and rejects unknown keys', () => {
    expect(parseRange(null, now).key).toBe(DEFAULT_RANGE);
    expect(parseRange('99h', now).key).toBe(DEFAULT_RANGE);
    expect(isRangeKey('7d')).toBe(true);
    expect(isRangeKey('7days')).toBe(false);
  });

  it('turns a range into a window and a bucket', () => {
    const day = parseRange('24h', now);
    expect(day.from.getTime()).toBe(now.getTime() - 24 * 3600_000);
    expect(day.bucket).toBe('hour');
    const week = parseRange('7d', now);
    expect(week.bucket).toBe('day');
    expect(week.to.getTime()).toBe(now.getTime());
    for (const option of RANGE_OPTIONS) {
      const r = parseRange(option.key, now);
      expect(r.from.getTime()).toBeLessThan(r.to.getTime());
    }
  });

  it('uses Cairo offsets, including summer time', () => {
    expect(cairoOffsetMinutes(new Date('2026-01-15T12:00:00Z'))).toBe(120);
    expect(cairoOffsetMinutes(new Date('2026-07-15T12:00:00Z'))).toBe(180);
  });

  it('starts the day at Cairo midnight, not UTC midnight', () => {
    // 2026-12-05 01:30 Cairo == 2026-12-04 23:30 UTC
    const start = cairoDayStart(new Date('2026-12-04T23:30:00Z'));
    expect(start.toISOString()).toBe('2026-12-04T22:00:00.000Z');
  });
});

describe('csv export', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvEscape('plain')).toBe('plain');
    expect(csvEscape('a,b')).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape('line\nbreak')).toBe('"line\nbreak"');
    expect(csvEscape(null)).toBe('');
  });

  it('blocks spreadsheet formula injection', () => {
    expect(csvEscape('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvEscape('+20')).toBe("'+20");
    expect(csvEscape('-5')).toBe("'-5");
    expect(csvEscape('@cmd')).toBe("'@cmd");
  });

  it('writes a BOM so Excel shows Arabic', () => {
    const csv = toCsv([{ key: 'a', label: 'الاسم' }], [{ a: 'كريم' }]);
    expect(csv.startsWith(CSV_BOM)).toBe(true);
    expect(csv).toContain('كريم');
    expect(csv.trim().split('\r\n')).toHaveLength(2);
  });

  it('builds a safe filename', () => {
    const name = exportFilename('live-users', '7d', new Date('2026-12-05T01:02:03Z'));
    expect(name).toBe('fortress-command-live-users-7d-2026-12-05-01-02-03.csv');
    expect(name.includes('/')).toBe(false);
  });
});

describe('system alerts', () => {
  const quiet: AlertSnapshot = {
    payoutsWaiting: 0,
    openTickets: 0,
    openReports: 0,
    drafts: 0,
    failedLoginsHour: 0,
    staffWithout2fa: 0,
    backupAgeHours: 1,
    dbLatencyMs: 20,
    aiConfigured: true,
    maintenanceActive: false,
    pendingVerifications: 0,
    pendingCampaigns: 0
  };

  it('stays quiet when every measurement is under its threshold', () => {
    expect(deriveAlerts(quiet)).toHaveLength(0);
  });

  it('fires on real thresholds and carries the measurement', () => {
    const alerts = deriveAlerts({
      ...quiet,
      payoutsWaiting: 2,
      staffWithout2fa: 1,
      dbLatencyMs: ALERT_THRESHOLDS.dbLatencyMs + 1,
      failedLoginsHour: ALERT_THRESHOLDS.failedLoginsHour,
      openTickets: ALERT_THRESHOLDS.openTickets
    });
    const ids = alerts.map((a) => a.id);
    expect(ids).toContain('payouts');
    expect(ids).toContain('staff-2fa');
    expect(ids).toContain('db-latency');
    expect(ids).toContain('failed-logins');
    expect(ids).toContain('tickets');
    expect(alerts.find((a) => a.id === 'payouts')?.detail).toContain('2');
    expect(alertCounts(alerts).critical).toBe(2);
    expect(alerts[0]?.severity).toBe('critical');
  });

  it('treats a missing backup as a warning with a reason', () => {
    const alerts = deriveAlerts({ ...quiet, backupAgeHours: null });
    expect(alerts.map((a) => a.id)).toEqual(['backup-none']);
    expect(alerts[0]?.detail.length).toBeGreaterThan(10);
  });
});

describe('fraud scoring', () => {
  it('grows with the count and never leaves 0-100', () => {
    for (const kind of ['shared_ip', 'referral_burst', 'payout_velocity', 'failed_logins'] as const) {
      expect(scoreSignal(kind, 1)).toBeLessThanOrEqual(scoreSignal(kind, 10));
      expect(scoreSignal(kind, 1000)).toBe(100);
      expect(scoreSignal(kind, 0)).toBeGreaterThanOrEqual(0);
    }
  });

  it('maps scores to severities', () => {
    expect(severityOf(80)).toBe('critical');
    expect(severityOf(60)).toBe('warning');
    expect(severityOf(10)).toBe('info');
  });

  it('merges stored triage decisions', () => {
    const rows = [
      { kind: 'shared_ip' as const, subjectId: '1.2.3.x', subjectLabel: '1.2.3.x', count: 4, detail: {}, score: 60 },
      { kind: 'referral_burst' as const, subjectId: 'u1', subjectLabel: 'kemo', count: 6, detail: {}, score: 50 }
    ];
    const merged = withStatus(rows, [{ kind: 'shared_ip', subjectId: '1.2.3.x', status: 'DISMISSED' }]);
    expect(merged.find((r) => r.subjectId === '1.2.3.x')?.status).toBe('DISMISSED');
    expect(merged.find((r) => r.subjectId === 'u1')?.status).toBe('OPEN');
  });
});

describe('consoles and reports', () => {
  it('registers the consoles the audit listed as missing', () => {
    const keys = CONSOLES.map((c) => c.key);
    expect(keys).toEqual(['roles', 'flags', 'backup', 'maintenance', 'integrations', 'fraud', 'reports']);
    for (const c of CONSOLES) {
      expect(Object.keys(PERMISSIONS)).toContain(c.permission);
      expect(Object.keys(PERMISSIONS)).toContain(c.writePermission);
    }
    expect(consoleByKey('flags')?.key).toBe('flags');
    expect(consoleByKey('nope')).toBeUndefined();
  });

  it('keeps report datasets to whitelisted tables with usable dimensions', () => {
    expect(DATASETS.length).toBeGreaterThan(5);
    for (const ds of DATASETS) {
      expect(ds.table).toMatch(/^[A-Z][A-Za-z]+$/);
      expect(ds.timeColumn).toMatch(/^[A-Za-z]+$/);
      expect(ds.dimensions.length).toBeGreaterThan(0);
      for (const dim of ds.dimensions) expect(dimensionLabel(dim).length).toBeGreaterThan(1);
    }
    expect(datasetByKey('users')?.table).toBe('User');
  });

  it('only declares feature flags that name a real consumer', () => {
    for (const flag of FLAG_DEFS) {
      expect(flag.consumer.startsWith('/api/')).toBe(true);
      expect(flag.key).toMatch(/^command\./);
    }
  });
});

describe('navigation', () => {
  it('links the command center and its consoles from the admin sidebar', () => {
    const nav = read('src/components/admin/nav.ts');
    expect(nav).toContain("href: '/admin/command'");
    // The consoles have their own admin pages now; the console routes still work.
    expect(nav).toContain("href: '/admin/flags'");
    expect(nav).toContain("href: '/admin/roles'");
  });

  it('points every sidebar href at a page that exists, with no route twice', () => {
    const nav = read('src/components/admin/nav.ts');
    const entries = [...nav.matchAll(/href: '([^']+)', label: '([^']+)', perm: '([^']+)'/g)].map((m) => ({ href: m[1], perm: m[3] })).filter((e) => e.href.startsWith('/admin'));

    // The same route under the same permission twice is a sidebar bug. One route
    // with two permissions (the support queue and the department view) is a
    // deliberate filtered view and stays.
    const seen = new Map<string, number>();
    for (const e of entries) {
      const key = `${e.href}|${e.perm}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    expect([...seen.entries()].filter(([, n]) => n > 1)).toEqual([]);

    const consolePage = join(__dirname, '..', 'src', 'app', 'admin', 'command', 'consoles', '[console]', 'page.tsx');
    const missing = entries.map((e) => e.href).filter((href) => {
      if (href.startsWith('/admin/command/consoles/')) return !existsSync(consolePage);
      const rel = href.replace('/admin', '').replace(/^\//, '');
      const file = rel === '' ? join(__dirname, '..', 'src', 'app', 'admin', 'page.tsx') : join(__dirname, '..', 'src', 'app', 'admin', rel, 'page.tsx');
      return !existsSync(file);
    });
    expect(missing).toEqual([]);
  });
});

describe('hardening: empty, slow and forbidden', () => {
  it('formats a missing number as a dash, never as NaN or a fake zero', () => {
    expect(n(null)).toBe('—');
    expect(n(undefined)).toBe('—');
    expect(n(Number.NaN)).toBe('—');
    expect(n(0)).toBe('0');
    expect(money(null)).toBe('—');
    expect(money(0)).toBe('0.00 USD');
    expect(pct(null)).toBe('—');
    expect(pct(0)).toBe('0.0%');
    expect(ago(null)).toBe('—');
    expect(cairoTime(null)).toBe('—');
    expect(cairoTime('not-a-date')).toBe('—');
  });

  it('starts every screen from an empty payload with nothing invented', () => {
    const blank = blankPayload('overview', '24h', new Date('2026-12-05T12:00:00Z'));
    expect(blank.kpis).toEqual([]);
    expect(blank.series).toEqual([]);
    expect(blank.tables).toEqual([]);
    expect(blank.unavailable).toEqual([]);
    expect(blank.generatedAt).toBe('2026-12-05T12:00:00.000Z');
  });

  it('returns an empty-but-valid payload when the database has zero rows', async () => {
    // A collector with no data still has to hand the UI a complete shape.
    const { COLLECTORS } = await import('@/lib/command/collect');
    const empty = async () => blankPayload('performance', '24h');
    const original = COLLECTORS.performance;
    (COLLECTORS as Record<string, unknown>).performance = empty;
    try {
      const payload = await collectScreen('performance', baseCtx());
      expect(Array.isArray(payload.tables)).toBe(true);
      expect(payload.tables.every((t) => Array.isArray(t.rows))).toBe(true);
      expect(payload.series.every((s) => Array.isArray(s.points))).toBe(true);
    } finally {
      (COLLECTORS as Record<string, unknown>).performance = original;
    }
  });

  it('fails a slow screen with a 504 the UI can explain', async () => {
    const { COLLECTORS } = await import('@/lib/command/collect');
    const slow = () => new Promise((resolve) => setTimeout(() => resolve(blankPayload('performance', '24h')), 500));
    const original = COLLECTORS.performance;
    (COLLECTORS as Record<string, unknown>).performance = slow;
    try {
      await expect(collectScreen('performance', { ...baseCtx(), timeoutMs: 10 })).rejects.toMatchObject({
        status: 504,
        code: 'COLLECT_TIMEOUT'
      });
    } finally {
      (COLLECTORS as Record<string, unknown>).performance = original;
    }
  });

  it('keeps the default deadline inside a serverless budget', () => {
    expect(COLLECT_TIMEOUT_MS).toBeGreaterThan(3_000);
    expect(COLLECT_TIMEOUT_MS).toBeLessThan(30_000);
  });

  it('answers a screen the viewer may not read with 403, not an empty payload', () => {
    const route = read('src/app/api/admin/command/[screen]/route.ts');
    expect(route).toContain('requirePermission(actor, def.permission)');
    expect(route).toContain('handleError');
    const ui = read('src/components/admin/command/ui.tsx');
    expect(ui).toContain('status === 403');
    expect(ui).toContain('status === 504');
  });

  it('shows every empty table an explanation instead of a blank box', () => {
    const source = read('src/components/admin/command/ui.tsx');
    expect(source).toContain('table.empty');
    expect(source).toContain('مفيش بيانات');
  });

  it('closes the live stream when the tab is hidden and caps the function', () => {
    const layout = read('src/app/admin/command/layout.tsx');
    expect(layout).toContain('visibilitychange');
    expect(layout).toContain('es.close()');
    const stream = read('src/app/api/admin/command/stream/route.ts');
    expect(stream).toContain('MAX_STREAM_MS');
    expect(stream).toContain("req.signal.addEventListener('abort'");
    // Ticks must not stack: no setInterval driver left in the stream.
    expect(stream.includes('setInterval(')).toBe(false);
    expect(stream).toContain('setTimeout(loop, TICK_MS)');
  });
});

function baseCtx() {
  return { range: parseRange('24h'), now: new Date('2026-12-05T12:00:00Z'), permissions: ['users.read'], isRoot: true };
}
