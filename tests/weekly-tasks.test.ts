import { describe, expect, it } from 'vitest';
import { periodKeyFor, weekStart, windowStart } from '../src/lib/tasks';

describe('weekly tasks', () => {
  it('week starts Monday 00:00 UTC', () => {
    expect(weekStart(new Date('2026-12-02T21:00:00Z')).toISOString()).toBe('2026-11-30T00:00:00.000Z');
    expect(weekStart(new Date('2026-11-30T00:00:00Z')).toISOString()).toBe('2026-11-30T00:00:00.000Z');
    expect(weekStart(new Date('2026-12-06T23:59:00Z')).toISOString()).toBe('2026-11-30T00:00:00.000Z');
  });
  it('period key is stable within a week and changes after', () => {
    const t = { kind: 'WEEKLY' as const, startsAt: null };
    expect(periodKeyFor(t, new Date('2026-12-02T10:00:00Z'))).toBe(periodKeyFor(t, new Date('2026-12-06T10:00:00Z')));
    expect(periodKeyFor(t, new Date('2026-12-07T00:00:01Z'))).toBe('2026-12-07');
    expect(windowStart(t, new Date('2026-12-02T10:00:00Z'))?.toISOString()).toBe('2026-11-30T00:00:00.000Z');
  });
});
