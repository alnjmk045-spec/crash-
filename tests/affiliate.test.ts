import { describe, expect, it } from 'vitest';
import { DEFAULT_REWARD_POINTS, MAX_REWARD_POINTS, linkCode, rewardFor } from '../src/lib/affiliate';

describe('affiliate links', () => {
  it('builds an ascii code from the member and the product', () => {
    const code = linkCode('Kareem_M', 'amazon-books');
    expect(code).toMatch(/^[a-z0-9-]+$/);
    expect(code.startsWith('kareemm-amazon-books-')).toBe(true);
  });

  it('falls back when the member name has nothing usable', () => {
    expect(linkCode('عربي', 'x')).toMatch(/^member-x-[a-z0-9]{4}$/);
  });

  it('gives two links different codes', () => {
    expect(linkCode('kareem', 'noon', () => 0.1)).not.toBe(linkCode('kareem', 'noon', () => 0.9));
  });
});

describe('affiliate rewards', () => {
  it('pays the product reward', () => {
    expect(rewardFor(700)).toBe(700);
  });

  it('falls back when a product has no reward set', () => {
    expect(rewardFor(null)).toBe(DEFAULT_REWARD_POINTS);
    expect(rewardFor(0)).toBe(DEFAULT_REWARD_POINTS);
    expect(rewardFor(-50)).toBe(DEFAULT_REWARD_POINTS);
  });

  it('never pays more than the ceiling', () => {
    expect(rewardFor(10_000_000)).toBe(MAX_REWARD_POINTS);
  });
});
