import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { boostedPoints, combinedEarnMultiplier, DEFAULT_EARN_MULTIPLIER_CAP } from '../src/lib/points';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('earn multiplier cap', () => {
  it('caps the combined membership x VIP multiplier at the cap', () => {
    expect(DEFAULT_EARN_MULTIPLIER_CAP).toBe(2);
    expect(combinedEarnMultiplier(3, 2, 2)).toBe(2);
    expect(combinedEarnMultiplier(2, 1, 2)).toBe(2);
    expect(combinedEarnMultiplier(3, 1, 2)).toBe(2);
    expect(combinedEarnMultiplier(1, 1.5, 2)).toBe(1.5);
    expect(combinedEarnMultiplier(1, 1, 2)).toBe(1);
    expect(combinedEarnMultiplier(3, 2, 3)).toBe(3);
  });

  it('pays the capped amount per action', () => {
    expect(boostedPoints(10, 3, 2, 2)).toBe(20);
    expect(boostedPoints(2, 3, 2, 2)).toBe(4);
    expect(boostedPoints(25, 3, 1, 2)).toBe(50);
    expect(boostedPoints(10, 1, 1, 2)).toBe(10);
    expect(boostedPoints(-5, 3, 2, 2)).toBe(-5);
  });

  it('reads the cap from the points.multiplierCap setting and defaults to x2', () => {
    const lib = src('lib/points.ts');
    expect(lib).toContain('points.multiplierCap');
    expect(lib).toContain('earnMultiplierCap');
    expect(lib).toContain('combinedEarnMultiplier');
    expect(src('app/api/points/redeem/route.ts')).not.toContain('multiplierCap');
  });

  it('does not overpromise in the plan copy', () => {
    const plans = src('lib/membership.ts');
    expect(plans).not.toContain('حد سحب نقاط يومي أعلى');
    expect(plans).not.toContain('نقاط مضاعفة ×3');
    expect(plans).toContain('بحد أقصى ×2');
  });
});
