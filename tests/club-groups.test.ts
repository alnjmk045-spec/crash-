import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PLATFORM_SHARE_BPS,
  periodEnd,
  priceForMonths,
  slugBase,
  slugify,
  splitDues
} from '../src/lib/club-groups';

describe('club dues split', () => {
  it('keeps 20% for the platform by default and gives the rest to the owner', () => {
    expect(DEFAULT_PLATFORM_SHARE_BPS).toBe(2000);
    expect(splitDues(1000, DEFAULT_PLATFORM_SHARE_BPS)).toEqual({ platformPoints: 200, ownerPoints: 800 });
  });

  it('never lets the two shares add up to more than the payment', () => {
    for (const amount of [1, 7, 99, 1234, 30_000]) {
      const { platformPoints, ownerPoints } = splitDues(amount, 2000);
      expect(platformPoints + ownerPoints).toBe(amount);
    }
  });

  it('clamps a nonsensical share to a sane band', () => {
    expect(splitDues(1000, -500).platformPoints).toBe(0);
    expect(splitDues(1000, 99_999).platformPoints).toBe(900);
  });

  it('prices whole months and clamps the range', () => {
    expect(priceForMonths(500, 1)).toBe(500);
    expect(priceForMonths(500, 3)).toBe(1500);
    expect(priceForMonths(500, 0)).toBe(500);
    expect(priceForMonths(500, 99)).toBe(6000);
  });

  it('extends a period by whole months', () => {
    const start = new Date('2026-12-07T00:00:00.000Z');
    expect(periodEnd(start, 1).toISOString().slice(0, 10)).toBe('2027-01-07');
    expect(periodEnd(start, 3).toISOString().slice(0, 10)).toBe('2027-03-07');
  });

  it('makes a url-safe slug with a suffix', () => {
    const slug = slugify('نادي النجوم');
    expect(slug).toMatch(/-[a-z0-9]{4}$/);
    expect(slug).not.toContain(' ');
    expect(slugify('Gold Club!')).toMatch(/^gold-club-[a-z0-9]{4}$/);
  });
});

describe('club slugs are always ascii', () => {
  it('transliterates an Arabic name instead of keeping it', () => {
    const slug = slugify('نادي فورتريس الذهبي');
    expect(slug).toMatch(/^[a-z0-9-]+$/);
    expect(slug.startsWith('nady')).toBe(true);
  });

  it('keeps latin names readable', () => {
    expect(slugBase('Fortress Golden Club')).toBe('fortress-golden-club');
    expect(slugBase('نادي  الذهبي')).toMatch(/^[a-z0-9-]+$/);
  });

  it('never returns an empty slug', () => {
    expect(slugBase('!!!')).toBe('club');
    expect(slugBase('نادي').length).toBeGreaterThan(0);
    expect(slugify('***')).toMatch(/^club-[a-z0-9]{4}$/);
  });

  it('gives two clubs with the same name different slugs', () => {
    expect(slugify('نادي فورتريس الذهبي')).not.toBe(slugify('نادي فورتريس الذهبي'));
  });
});
