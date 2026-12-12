import { describe, expect, it } from 'vitest';
import { cairoDay, periodKeyFor, weekStart, windowStart } from '../src/lib/tasks';

describe('weekly tasks', () => {
  it('week starts Monday 00:00 Cairo', () => {
    expect(weekStart(new Date('2026-12-02T21:00:00Z')).toISOString()).toBe('2026-11-29T22:00:00.000Z');
    expect(weekStart(new Date('2026-11-30T22:00:00Z')).toISOString()).toBe('2026-11-29T22:00:00.000Z');
    // Sunday 23:00 Cairo is still the same week
    expect(weekStart(new Date('2026-12-06T21:00:00Z')).toISOString()).toBe('2026-11-29T22:00:00.000Z');
    // one minute into Monday in Cairo, the week turns
    expect(weekStart(new Date('2026-12-06T22:01:00Z')).toISOString()).toBe('2026-12-06T22:00:00.000Z');
  });

  it('period key is stable within a week and changes at Cairo Monday', () => {
    const t = { kind: 'WEEKLY' as const, startsAt: null };
    expect(periodKeyFor(t, new Date('2026-12-02T10:00:00Z'))).toBe('2026-11-30');
    expect(periodKeyFor(t, new Date('2026-12-06T21:00:00Z'))).toBe('2026-11-30');
    expect(periodKeyFor(t, new Date('2026-12-06T22:01:00Z'))).toBe('2026-12-07');
    expect(windowStart(t, new Date('2026-12-02T10:00:00Z'))?.toISOString()).toBe('2026-11-29T22:00:00.000Z');
  });

  it('a Cairo day is not a UTC day', () => {
    expect(cairoDay(new Date('2026-12-02T21:00:00Z'))).toBe('2026-12-02');
    expect(cairoDay(new Date('2026-12-02T22:30:00Z'))).toBe('2026-12-03');
  });

  it('the daily reset follows Cairo summer time too', () => {
    // Cairo is UTC+3 in July, so its day starts at 21:00 UTC the evening before
    expect(windowStart({ kind: 'DAILY', startsAt: null }, new Date('2026-07-15T12:00:00Z'))?.toISOString()).toBe('2026-07-14T21:00:00.000Z');
    expect(cairoDay(new Date('2026-07-14T21:30:00Z'))).toBe('2026-07-15');
  });
});
