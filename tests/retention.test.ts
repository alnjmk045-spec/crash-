import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { METRICS, cairoDayKey } from '../src/lib/metrics';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('daily nudge', () => {
  const nudge = src('lib/daily-nudge.ts');

  it('claims the day before sending, so a member can never get two nudges', () => {
    const claim = nudge.indexOf('nudgeLog.create');
    const send = nudge.lastIndexOf('await sendTelegramMessage');
    expect(claim).toBeGreaterThan(-1);
    expect(send).toBeGreaterThan(-1);
    expect(claim).toBeLessThan(send);
  });

  it('skips people who already claimed today, opted out, or joined today', () => {
    expect(nudge).toContain("reason: 'DAILY_LOGIN'");
    expect(nudge).toContain('dailyReminder: true');
    expect(nudge).toContain('createdAt: { lt: midnight }');
  });

  it('is a protected cron route', () => {
    const route = src('app/api/cron/daily-nudge/route.ts');
    expect(route).toContain('CRON_SECRET');
    expect(route).toContain('timingSafeEqual');
    expect(route).toMatch(/if \(!authorized\(req\)\) return fail\(401/);
  });

  it('writes down what the push run delivered, not just that it ran', () => {
    // The counts used to exist only in the cron response, so the next day there
    // was no record of whether a push reached a device.
    expect(nudge).toContain('result.pushFailed += pushed.failed');
    expect(nudge).toContain("await bump('push_sent', result.pushSent)");
    expect(nudge).toContain("await bump('push_failed', result.pushFailed)");
    const metrics = src('lib/metrics.ts');
    expect(metrics).toContain("'push_sent'");
    expect(metrics).toContain("'push_failed'");
  });

  it('can be switched off from settings', () => {
    expect(src('app/api/account/daily-reminder/route.ts')).toContain('dailyReminder');
    expect(src('components/DailyReminderCard.tsx')).toContain('/api/account/daily-reminder');
    // The settings page gates the route; SettingsClient renders the cards.
    expect(src('app/settings/SettingsClient.tsx')).toContain('DailyReminderCard');
  });
});

describe('funnel counters are anonymous', () => {
  it('stores only a day, a name and a count', () => {
    const schema = readFileSync(join(__dirname, '..', 'prisma', 'schema.prisma'), 'utf8');
    const model = schema.slice(schema.indexOf('model DailyMetric'));
    const body = model.slice(0, model.indexOf('}'));
    expect(body).toContain('day');
    expect(body).toContain('name');
    expect(body).toContain('count');
    for (const pii of ['userId', 'ip', 'userAgent', 'email', 'session']) {
      expect(body.toLowerCase()).not.toContain(pii.toLowerCase());
    }
  });

  it('counts the funnel steps that matter', () => {
    // The five funnel steps first, then the scheduled-run markers that prove a
    // job actually fired on a day when it had nothing to send.
    expect([...METRICS]).toEqual([
      'landing_view',
      'signup_start',
      'signup_done',
      'daily_claim',
      'daily_return',
      'nudge_run',
      'shift_sweep_run',
      'push_sent',
      'push_failed',
      'commission_run'
    ]);
    expect(src('app/page.tsx')).toContain("bump('landing_view')");
    expect(src('app/api/auth/register/route.ts')).toContain("bump('signup_done')");
    expect(src('app/api/auth/login/route.ts')).toContain("bump('daily_claim')");
    expect(src('app/api/auth/login/route.ts')).toContain("bump('daily_return')");
  });

  it('only lets the browser report the two harmless counters', () => {
    const route = src('app/api/metrics/route.ts');
    expect(route).toContain("['landing_view', 'signup_start']");
    expect(src('app/api/admin/funnel/route.ts')).toContain("requirePermission(user, 'reports.read')");
  });

  it('keys days by the platform timezone', () => {
    expect(cairoDayKey(new Date('2026-12-04T22:30:00Z'))).toBe('2026-12-05');
  });
});
