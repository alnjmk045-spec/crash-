import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('autopilot event triggers', () => {
  const engine = repo('src/lib/autopilot.ts');
  const events = repo('src/lib/autopilot-events.ts');
  const schema = repo('prisma/schema.prisma');
  const api = repo('src/app/api/admin/autopilot/route.ts');

  it('reads six real domain events and nothing invented', () => {
    const kinds = events.slice(events.indexOf('EVENT_KINDS = ['), events.indexOf('] as const'));
    for (const kind of [
      'USER_SIGNUP',
      'VIDEO_PUBLISHED',
      'PAYOUT_REQUESTED',
      'TICKET_OPENED',
      'REPORT_FILED',
      'EARNINGS_APPROVED'
    ]) {
      expect(kinds).toContain(kind);
    }
    expect(kinds.match(/'[A-Z_]+'/g)?.length).toBe(6);
  });

  it('counts each event from its own table and its own timestamp', () => {
    expect(events).toContain('prisma.user.count');
    expect(events).toContain('prisma.video.count');
    expect(events).toContain('prisma.payout.count');
    expect(events).toContain('requestedAt: { gte: since }');
    expect(events).toContain('prisma.supportTicket.count');
    expect(events).toContain('prisma.report.count');
    expect(events).toContain('prisma.earningsLedger.count');
    expect(events).toContain('approvedAt: { gte: since }');
  });

  it('gates the existing engine instead of adding a second one', () => {
    const gate = engine.indexOf('---- event gate');
    const quiet = engine.indexOf('isQuietHour(rule, now)');
    expect(gate).toBeGreaterThan(-1);
    // The event gate must run before the cadence checks, so a rule without
    // enough events never reaches delivery.
    expect(gate).toBeLessThan(quiet);
    // One delivery path only.
    expect(engine.match(/export async function runRule/g)?.length).toBe(1);
  });

  it('lets a manual run bypass the gate', () => {
    expect(engine).toContain("if (rule.triggerEvent && trigger !== 'manual')");
  });

  it('stops a once-only trigger after it fires', () => {
    expect(engine).toContain('const stopAfterFire = !!rule.triggerEvent && rule.triggerOnce');
    expect(engine).toContain("status: 'PAUSED' as const");
  });

  it('keeps the trigger block nullable so old rules keep their cadence', () => {
    expect(schema).toContain('enum AutoPilotEvent');
    expect(schema).toMatch(/triggerEvent\s+AutoPilotEvent\?/);
    expect(schema).toMatch(/triggerThreshold\s+Int\s+@default\(1\)/);
    expect(schema).toMatch(/triggerWindowHours\s+Int\s+@default\(24\)/);
  });

  it('ships the migration with a rollback in both places', () => {
    const dir = 'prisma/migrations/20261280000000_autopilot_event_triggers';
    expect(existsSync(join(__dirname, '..', dir, 'migration.sql'))).toBe(true);
    expect(existsSync(join(__dirname, '..', dir, 'rollback.sql'))).toBe(true);
    expect(existsSync(join(__dirname, '..', 'docs/rollback/20261280000000_autopilot_event_triggers.sql'))).toBe(true);
    const rollback = repo(`${dir}/rollback.sql`);
    expect(rollback).toContain('DROP COLUMN IF EXISTS "triggerEvent"');
    expect(rollback).toContain('DROP TYPE IF EXISTS "AutoPilotEvent"');
  });

  it('validates the trigger on the API and re-arms when it changes', () => {
    expect(api).toContain('triggerEvent: z.enum(EVENT_KINDS).nullish()');
    expect(api).toContain('const retrigger =');
    expect(api).toContain('triggerFiredAt: null');
  });
});
