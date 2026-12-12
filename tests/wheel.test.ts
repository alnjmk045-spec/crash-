import { describe, expect, it } from 'vitest';
import { bonusFor, computeStreak, nextCairoMidnight, parseBonuses, parseTiers, pickTier, previousDay } from '@/lib/wheel';
import { cairoDayKey } from '@/lib/metrics';

describe('wheel tiers and streaks', () => {
  it('drops tiers that cannot pay out', () => {
    const tiers = parseTiers([
      { label: '10', points: 10, weight: 5 },
      { label: 'bad', points: 'x', weight: 1 },
      { label: 'zero weight', points: 50, weight: 0 },
      { label: 'negative', points: -5, weight: 1 },
      null
    ]);
    expect(tiers).toEqual([{ label: '10', points: 10, weight: 5 }]);
    expect(parseTiers(undefined)).toEqual([]);
    expect(parseTiers('nope')).toEqual([]);
  });

  it('picks by weight and never falls outside the list', () => {
    const tiers = [
      { label: 'a', points: 5, weight: 1 },
      { label: 'b', points: 10, weight: 3 }
    ];
    expect(pickTier(tiers, 0)).toBe(0);
    expect(pickTier(tiers, 0.249)).toBe(0);
    expect(pickTier(tiers, 0.25)).toBe(1);
    expect(pickTier(tiers, 0.999999)).toBe(1);
    expect(pickTier(tiers, 5)).toBe(1);
    expect(pickTier(tiers, -1)).toBe(0);
  });

  it('counts the day before across a month and a year boundary', () => {
    expect(previousDay('2026-12-13')).toBe('2026-12-12');
    expect(previousDay('2026-01-01')).toBe('2025-12-31');
    expect(previousDay('2026-03-01')).toBe('2026-02-28');
  });

  it('counts a streak that stops at a missed day', () => {
    const spun = new Set(['2026-12-12', '2026-12-11', '2026-12-10', '2026-12-08']);
    expect(computeStreak(spun, '2026-12-12')).toBe(3);
    expect(computeStreak(spun, '2026-12-09')).toBe(0);
    expect(computeStreak(new Set(), '2026-12-12')).toBe(0);
  });

  it('pays a milestone only on its own day', () => {
    const bonuses = parseBonuses([{ day: 7, points: 50 }, { day: 3, points: 10 }, { day: 0, points: 99 }]);
    expect(bonuses.map((b) => b.day)).toEqual([3, 7]);
    expect(bonusFor(3, bonuses)).toBe(10);
    expect(bonusFor(4, bonuses)).toBe(0);
    expect(bonusFor(7, bonuses)).toBe(50);
  });
});

describe('the Cairo day', () => {
  it('rolls over at Cairo midnight, not UTC midnight', () => {
    // 23:30 in Cairo on 12 December is 21:30 UTC.
    expect(cairoDayKey(new Date('2026-12-12T21:30:00Z'))).toBe('2026-12-12');
    // 00:30 in Cairo on 13 December is 22:30 UTC on the 12th.
    expect(cairoDayKey(new Date('2026-12-12T22:30:00Z'))).toBe('2026-12-13');
  });

  it('opens the next spin at the next Cairo midnight', () => {
    // Cairo is UTC+2 in January, so midnight local is 22:00 UTC the day before.
    expect(nextCairoMidnight(new Date('2026-01-15T10:00:00Z')).toISOString()).toBe('2026-01-15T22:00:00.000Z');
    // One minute before midnight, the reset is that same midnight.
    expect(nextCairoMidnight(new Date('2026-01-15T21:59:00Z')).toISOString()).toBe('2026-01-15T22:00:00.000Z');
  });
});
