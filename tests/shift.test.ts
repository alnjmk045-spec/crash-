import { describe, expect, it } from 'vitest';
import { cairoClock, isInShift, isOnlineAt, ONLINE_WINDOW_MIN } from '../src/lib/shift';

// Africa/Cairo is UTC+2 in December (no DST).
const at = (utcIso: string) => new Date(utcIso);

describe('cairoClock', () => {
  it('converts UTC to Cairo weekday and minutes', () => {
    // 2026-12-03 is a Thursday; 06:30 UTC = 08:30 Cairo.
    const c = cairoClock(at('2026-12-03T06:30:00Z'));
    expect(c.day).toBe(4);
    expect(c.minutes).toBe(8 * 60 + 30);
  });
});

describe('isInShift', () => {
  const allWeek = [0, 1, 2, 3, 4, 5, 6];

  it('allows everything when no shift is set or the shift is inactive', () => {
    expect(isInShift(null, at('2026-12-03T06:30:00Z'))).toBe(true);
    expect(isInShift({ days: allWeek, startMin: 0, endMin: 0, active: false }, at('2026-12-03T06:30:00Z'))).toBe(true);
  });

  it('respects a plain daily window', () => {
    const shift = { days: allWeek, startMin: 9 * 60, endMin: 17 * 60, active: true };
    expect(isInShift(shift, at('2026-12-03T08:00:00Z'))).toBe(true); // 10:00 Cairo
    expect(isInShift(shift, at('2026-12-03T14:59:00Z'))).toBe(true); // 16:59 Cairo
    expect(isInShift(shift, at('2026-12-03T15:01:00Z'))).toBe(false); // 17:01 Cairo
    expect(isInShift(shift, at('2026-12-03T05:00:00Z'))).toBe(false); // 07:00 Cairo
  });

  it('filters by weekday', () => {
    const sunToThu = { days: [0, 1, 2, 3, 4], startMin: 9 * 60, endMin: 17 * 60, active: true };
    expect(isInShift(sunToThu, at('2026-12-03T08:00:00Z'))).toBe(true); // Thursday 10:00
    expect(isInShift(sunToThu, at('2026-12-04T08:00:00Z'))).toBe(false); // Friday 10:00
  });

  it('handles overnight shifts that wrap midnight', () => {
    const night = { days: [1], startMin: 22 * 60, endMin: 6 * 60, active: true }; // Monday 22:00 -> 06:00
    expect(isInShift(night, at('2026-12-07T20:30:00Z'))).toBe(true); // Monday 22:30 Cairo
    expect(isInShift(night, at('2026-12-08T03:00:00Z'))).toBe(true); // Tuesday 05:00 Cairo (tail of Monday's shift)
    expect(isInShift(night, at('2026-12-08T05:30:00Z'))).toBe(false); // Tuesday 07:30 Cairo
    expect(isInShift(night, at('2026-12-07T10:00:00Z'))).toBe(false); // Monday 12:00 Cairo
  });

  it('does not count the early-morning tail from the current day', () => {
    // Tuesday-scheduled overnight shift starts Tuesday 22:00, so Tuesday
    // 05:00 is NOT covered: that hour is the tail of Monday's (unscheduled)
    // shift. The old code wrongly counted it via days.includes(day).
    const tueNight = { days: [2], startMin: 22 * 60, endMin: 6 * 60, active: true };
    expect(isInShift(tueNight, at('2026-12-08T03:00:00Z'))).toBe(false); // Tuesday 05:00 Cairo
    expect(isInShift(tueNight, at('2026-12-09T03:00:00Z'))).toBe(true); // Wednesday 05:00 Cairo (tail of Tuesday's shift)
    expect(isInShift(tueNight, at('2026-12-08T20:30:00Z'))).toBe(true); // Tuesday 22:30 Cairo (start)
  });
});

describe('isOnlineAt', () => {
  it('counts a heartbeat inside the window as online', () => {
    const now = at('2026-12-03T08:00:00Z');
    expect(isOnlineAt(at('2026-12-03T07:58:00Z'), now)).toBe(true);
    expect(isOnlineAt(at('2026-12-03T07:50:00Z'), now)).toBe(false);
    expect(isOnlineAt(null, now)).toBe(false);
  });

  it('uses the configured window', () => {
    const now = at('2026-12-03T08:00:00Z');
    const edge = new Date(now.getTime() - ONLINE_WINDOW_MIN * 60_000);
    expect(isOnlineAt(edge, now)).toBe(true);
    expect(isOnlineAt(new Date(edge.getTime() - 1), now)).toBe(false);
  });
});

import { boundaryDue, cairoMidnightUtc } from '../src/lib/shift';

describe('boundaryDue', () => {
  const allWeek = [0, 1, 2, 3, 4, 5, 6];

  it('fires start and end within the window, once each', () => {
    const shift = { days: allWeek, startMin: 9 * 60, endMin: 17 * 60 };
    expect(boundaryDue(shift, 4, 9 * 60 + 10)).toBe('start');
    expect(boundaryDue(shift, 4, 17 * 60 + 59)).toBe('end');
    expect(boundaryDue(shift, 4, 12 * 60)).toBeNull();
    expect(boundaryDue(shift, 4, 18 * 60 + 30)).toBeNull(); // past the window
  });

  it('respects working days', () => {
    const sunToThu = { days: [0, 1, 2, 3, 4], startMin: 9 * 60, endMin: 17 * 60 };
    expect(boundaryDue(sunToThu, 5, 9 * 60 + 5)).toBeNull(); // Friday: no shift
  });

  it('handles overnight shifts: the morning end belongs to yesterday', () => {
    const night = { days: [1], startMin: 22 * 60, endMin: 6 * 60 }; // Monday 22:00 -> 06:00
    expect(boundaryDue(night, 1, 22 * 60 + 15)).toBe('start'); // Monday 22:15
    expect(boundaryDue(night, 2, 6 * 60 + 10)).toBe('end'); // Tuesday 06:10
    expect(boundaryDue(night, 1, 6 * 60 + 10)).toBeNull(); // Monday 06:10: not this shift's end
  });
});

describe('cairoMidnightUtc', () => {
  it('maps a Cairo afternoon to 22:00 UTC the previous day in winter (UTC+2)', () => {
    expect(cairoMidnightUtc(at('2026-12-03T14:00:00Z')).toISOString()).toBe('2026-12-02T22:00:00.000Z');
  });
  it('respects Egypt DST in summer (UTC+3)', () => {
    expect(cairoMidnightUtc(at('2026-07-15T12:00:00Z')).toISOString()).toBe('2026-07-14T21:00:00.000Z');
  });
});
