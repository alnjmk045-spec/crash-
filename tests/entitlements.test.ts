import { describe, expect, it } from 'vitest';
import { discountPoints, entitlementsFor, meetsTier, memberPrice, tierRank, TIER_BENEFITS } from '../src/lib/entitlements';

describe('membership entitlements', () => {
  it('ranks the three tiers in order', () => {
    expect(tierRank('FREE')).toBe(0);
    expect(tierRank('PRO')).toBe(1);
    expect(tierRank('ELITE')).toBe(2);
    expect(tierRank(null)).toBe(0);
  });

  it('treats a null requirement as open to everyone', () => {
    expect(meetsTier('FREE', null)).toBe(true);
    expect(meetsTier('FREE', 'PRO')).toBe(false);
    expect(meetsTier('PRO', 'PRO')).toBe(true);
    expect(meetsTier('ELITE', 'PRO')).toBe(true);
    expect(meetsTier('PRO', 'ELITE')).toBe(false);
  });

  it('never sells a withdrawal speed-up as a benefit', () => {
    const keys = Object.values(TIER_BENEFITS).flatMap((b) => Object.keys(b));
    expect(keys.some((k) => /withdraw|payout|cash/i.test(k))).toBe(false);
  });

  it('gives paid tiers a store discount and free members none', () => {
    expect(entitlementsFor('FREE').storeDiscountPct).toBe(0);
    expect(entitlementsFor('PRO').storeDiscountPct).toBe(5);
    expect(entitlementsFor('ELITE').storeDiscountPct).toBe(10);
  });

  it('keeps the multiplier at least 1 even when a caller passes 0', () => {
    expect(entitlementsFor('PRO', 0).multiplier).toBe(1);
    expect(entitlementsFor('PRO', 2).multiplier).toBe(2);
  });

  it('computes a discount in whole points and never exceeds the price', () => {
    expect(discountPoints(1000, 0)).toBe(0);
    expect(discountPoints(1000, 5)).toBe(50);
    expect(discountPoints(999, 10)).toBe(99);
    expect(discountPoints(1200, 5)).toBe(60);
    expect(discountPoints(10, 90)).toBe(9);
  });

  it('prices an item at the member rate', () => {
    expect(memberPrice(1200, 0)).toBe(1200);
    expect(memberPrice(1200, 5)).toBe(1140);
    expect(memberPrice(1200, 10)).toBe(1080);
    expect(memberPrice(0, 10)).toBe(0);
  });
});
