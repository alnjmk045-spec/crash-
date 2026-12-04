import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { METRICS } from '../src/lib/metrics';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');
const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('scheduled-run markers', () => {
  it('exposes a marker per scheduled job in the funnel counters', () => {
    expect(METRICS).toContain('nudge_run');
    expect(METRICS).toContain('shift_sweep_run');
  });

  it('records the marker after the work runs, not before the auth check', () => {
    const nudge = src('app/api/cron/daily-nudge/route.ts');
    expect(nudge).toContain("bump('nudge_run')");
    expect(nudge.indexOf("bump('nudge_run')")).toBeGreaterThan(nudge.indexOf('runDailyNudge()'));

    const sweep = src('app/api/cron/shift-sweep/route.ts');
    expect(sweep).toContain("bump('shift_sweep_run')");
    expect(sweep.indexOf("bump('shift_sweep_run')")).toBeGreaterThan(sweep.indexOf('runShiftBoundarySweep()'));
  });
});

describe('member funnel', () => {
  it('counts a member once per Cairo day, not once per page view', () => {
    const lib = src('lib/metrics.ts');
    expect(lib).toContain('memberDay.createMany');
    expect(lib).toContain('skipDuplicates: true');
    expect(lib).toContain("if (r.count > 0) await bump('daily_return')");
    expect(lib).toContain('export async function bumpMemberDay');
  });

  it('records the active member-day from the session endpoint', () => {
    expect(src('app/api/auth/me/route.ts')).toContain('bumpMemberDay(user.id)');
  });

  it('keeps the signup and claim counters wired', () => {
    expect(src('app/api/auth/register/route.ts')).toContain("bump('signup_done')");
    expect(src('app/register/page.tsx')).toContain("name: 'signup_start'");
    expect(src('app/api/auth/login/route.ts')).toContain("bump('daily_claim')");
  });

  it('ships a table for the claim, guarded for production', () => {
    const migration = 'prisma/migrations/20261235000000_member_day_metric/migration.sql';
    expect(existsSync(join(__dirname, '..', migration))).toBe(true);
    expect(repo(migration)).toContain('CREATE TABLE IF NOT EXISTS "MemberDay"');
    expect(repo('prisma/schema.prisma')).toContain('@@unique([userId, day])');
  });
});

describe('sponsored ad events', () => {
  it('dedupes without throwing a unique-constraint error', () => {
    const route = src('app/api/ads/event/route.ts');
    expect(route).toContain('adEvent.createMany');
    expect(route).toContain('skipDuplicates: true');
    expect(route).not.toContain('adEvent.create(');
    expect(route).toContain('duplicate: true');
  });
});

describe('reminder channel prompt', () => {
  it('is shown to signed-in members with no channel and can be dismissed', () => {
    const prompt = src('components/ChannelPrompt.tsx');
    expect(prompt).toContain('fortress_channel_prompt_dismissed_at');
    expect(prompt).toContain('/settings#telegram');
    expect(prompt).toContain('/settings#reminder');
    expect(src('components/Shell.tsx')).toContain('<ChannelPrompt');
  });

  it('exposes the member channel state from the session endpoint', () => {
    expect(src('app/api/auth/me/route.ts')).toContain('channels: { telegram: Boolean(user.telegramId), push: pushSubs > 0 }');
  });
});
