import { describe, expect, it } from 'vitest';
import { DEFAULT_VERIFICATION_PRICE_POINTS, parsePricePoints } from '@/lib/paid-verification';
import { BOOST_WEIGHT, boostCost, boostEnd, parseBoostHours, DEFAULT_BOOST_PRICE_POINTS } from '@/lib/boosts';
import {
  MAX_SPONSORS_PER_CONTEST,
  cleanBrandName,
  validSponsorAmount
} from '@/lib/competition-sponsors';

describe('verification fee', () => {
  it('defaults to a real price', () => {
    expect(DEFAULT_VERIFICATION_PRICE_POINTS).toBe(5_000);
    expect(parsePricePoints(null, DEFAULT_VERIFICATION_PRICE_POINTS)).toBe(5_000);
    expect(parsePricePoints('', DEFAULT_VERIFICATION_PRICE_POINTS)).toBe(5_000);
  });

  it('takes a configured price and allows free', () => {
    expect(parsePricePoints('7500', DEFAULT_VERIFICATION_PRICE_POINTS)).toBe(7_500);
    expect(parsePricePoints('0', DEFAULT_VERIFICATION_PRICE_POINTS)).toBe(0);
  });

  it('ignores nonsense instead of charging it', () => {
    expect(parsePricePoints('abc', DEFAULT_VERIFICATION_PRICE_POINTS)).toBe(5_000);
    expect(parsePricePoints('-100', DEFAULT_VERIFICATION_PRICE_POINTS)).toBe(5_000);
    expect(parsePricePoints('99999999999', DEFAULT_VERIFICATION_PRICE_POINTS)).toBe(1_000_000);
  });
});

describe('boosts', () => {
  it('prices a window per started day', () => {
    expect(DEFAULT_BOOST_PRICE_POINTS).toBe(2_000);
    expect(boostCost(2_000, 24)).toBe(2_000);
    expect(boostCost(2_000, 48)).toBe(4_000);
    expect(boostCost(2_000, 72)).toBe(6_000);
    expect(boostCost(2_000, 25)).toBe(4_000);
    expect(boostCost(0, 24)).toBe(0);
  });

  it('ends the window where it says', () => {
    const from = new Date('2026-12-07T00:00:00.000Z');
    expect(boostEnd(from, 24).toISOString()).toBe('2026-12-08T00:00:00.000Z');
    expect(boostEnd(from, 72).toISOString()).toBe('2026-12-10T00:00:00.000Z');
  });

  it('only accepts the offered windows', () => {
    expect(parseBoostHours(24)).toBe(24);
    expect(parseBoostHours('48')).toBe(48);
    expect(parseBoostHours(72)).toBe(72);
    expect(parseBoostHours(25)).toBe(24);
    expect(parseBoostHours('x')).toBe(24);
    expect(BOOST_WEIGHT).toBeGreaterThan(1);
  });
});

describe('competition sponsorship', () => {
  it('only accepts a sane amount', () => {
    expect(validSponsorAmount(5_000)).toBe(true);
    expect(validSponsorAmount(4_999)).toBe(false);
    expect(validSponsorAmount(500_000)).toBe(true);
    expect(validSponsorAmount(500_001)).toBe(false);
    expect(validSponsorAmount(Number.NaN)).toBe(false);
  });

  it('cleans a brand name and rejects junk', () => {
    expect(cleanBrandName('  محل   النور  ')).toBe('محل النور');
    expect(cleanBrandName('a')).toBeNull();
    expect(cleanBrandName('   ')).toBeNull();
    expect(cleanBrandName('x'.repeat(61))).toBeNull();
  });

  it('caps how many sponsors one competition carries', () => {
    expect(MAX_SPONSORS_PER_CONTEST).toBe(3);
  });
});
