import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import { bonusFor, parseBonuses, parseTiers, pickTier } from '../src/lib/wheel';

/**
 * The wheel's numbers are defaults now rather than an empty table, so these
 * tests hold the shape the platform promises: about fourteen reward points a
 * spin, a milestone at 3, 7 and 30 days, and 20 redeemable points for an
 * approved video. The reward wallet cannot be converted to money, which is why
 * these numbers are safe to set without the owner naming each one.
 */
describe('wheel defaults', () => {
  const tiers = parseTiers(DEFAULT_SETTINGS.wheelTiers);

  it('ships five usable tiers', () => {
    expect(tiers).toHaveLength(5);
    for (const t of tiers) {
      expect(t.points).toBeGreaterThanOrEqual(0);
      expect(t.weight).toBeGreaterThan(0);
      expect(t.label).not.toBe('');
    }
  });

  it('averages about fourteen points a spin', () => {
    const total = tiers.reduce((n, t) => n + t.weight, 0);
    const expected = tiers.reduce((n, t) => n + t.points * t.weight, 0) / total;
    expect(expected).toBeGreaterThan(13);
    expect(expected).toBeLessThan(15);
  });

  it('every tier can be rolled, and the weights cover the whole ring', () => {
    const total = tiers.reduce((n, t) => n + t.weight, 0);
    const hit = new Set<number>();
    for (let i = 0; i < total; i += 1) hit.add(pickTier(tiers, i / total));
    expect(hit.size).toBe(tiers.length);
  });

  it('pays a streak milestone at 3, 7 and 30 days', () => {
    const bonuses = parseBonuses(DEFAULT_SETTINGS.streakBonuses);
    expect(bonuses.map((b) => b.day)).toEqual([3, 7, 30]);
    expect(bonusFor(3, bonuses)).toBe(10);
    expect(bonusFor(7, bonuses)).toBe(25);
    expect(bonusFor(30, bonuses)).toBe(100);
    expect(bonusFor(4, bonuses)).toBe(0);
  });

  it('the wheel is on, and video approval still pays 20 redeemable points', () => {
    expect(DEFAULT_SETTINGS.wheelEnabled).toBe(true);
    expect(DEFAULT_SETTINGS.videoApprovalPoints).toBe(20);
  });
});
