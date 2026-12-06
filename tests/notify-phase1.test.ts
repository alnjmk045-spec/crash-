import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { pushPlan, quietEnd, inQuietHours, urgencyForType, cairoHour } from '@/lib/quiet-hours';

describe('quiet hours', () => {
  it('treats 22:00-08:00 Cairo as quiet', () => {
    expect(inQuietHours(22)).toBe(true);
    expect(inQuietHours(23)).toBe(true);
    expect(inQuietHours(3)).toBe(true);
    expect(inQuietHours(7)).toBe(true);
    expect(inQuietHours(8)).toBe(false);
    expect(inQuietHours(21)).toBe(false);
  });

  it('reads the Cairo clock, not the server clock', () => {
    // 01:00 UTC in December is 03:00 in Cairo (UTC+2).
    expect(cairoHour(new Date('2026-12-06T01:00:00Z'))).toBe(3);
  });

  it('holds a normal push to 08:00 Cairo and lets an urgent one through', () => {
    const night = new Date('2026-12-06T01:00:00Z'); // 03:00 Cairo
    expect(pushPlan('urgent', night)).toBe('now');
    expect(pushPlan('normal', night)).toBe('hold');
    expect(pushPlan('silent', night)).toBe('none');
    const noon = new Date('2026-12-06T10:00:00Z'); // 12:00 Cairo
    expect(pushPlan('normal', noon)).toBe('now');
  });

  it('resolves the held push to 08:00 Cairo, same day or next', () => {
    expect(quietEnd(new Date('2026-12-06T01:00:00Z')).toISOString()).toBe('2026-12-06T06:00:00.000Z');
    expect(quietEnd(new Date('2026-12-06T20:30:00Z')).toISOString()).toBe('2026-12-07T06:00:00.000Z');
  });

  it('keeps social chatter out of push and money in it', () => {
    expect(urgencyForType('LIKE')).toBe('silent');
    expect(urgencyForType('FOLLOW')).toBe('silent');
    expect(urgencyForType('COMMENT')).toBe('silent');
    expect(urgencyForType('EARNINGS')).toBe('urgent');
    expect(urgencyForType('SYSTEM')).toBe('urgent');
    expect(urgencyForType('SUPPORT')).toBe('urgent');
  });
});

describe('the watcher stays outside the money paths', () => {
  const src = readFileSync('src/app/api/cron/notify-watch/route.ts', 'utf8');

  it('reads payouts and never writes to them', () => {
    expect(src).toContain('FROM "Payout"');
    expect(src).not.toMatch(/prisma\.payout\.(update|create|delete)/);
    expect(src).not.toMatch(/prisma\.clubWithdrawalRequest\.(update|create|delete)/);
    expect(src).not.toMatch(/prisma\.clubDepositRequest\.(update|create|delete)/);
  });

  it('starts from now instead of replaying history as notifications', () => {
    expect(src).toContain('startCursor');
  });
});
