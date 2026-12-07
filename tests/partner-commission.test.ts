import { describe, expect, it } from 'vitest';
import { MAX_RATE_BPS, cleanRates, effectiveTerms } from '@/lib/partner/rates';

const DEFAULTS = { rates: [1000, 300, 100], monthlyCap: 50000 };

describe('cleanRates', () => {
  it('keeps whole basis points as they are', () => {
    expect(cleanRates([1200, 250, 50])).toEqual([1200, 250, 50]);
  });

  it('treats an empty or missing list as no override', () => {
    expect(cleanRates([])).toEqual([]);
    expect(cleanRates(null)).toEqual([]);
    expect(cleanRates(undefined)).toEqual([]);
  });

  it('cuts anything deeper than the program pays', () => {
    expect(cleanRates([1000, 300, 100, 25, 10])).toEqual([1000, 300, 100]);
  });

  it('clamps above the ceiling and drops fractions', () => {
    expect(cleanRates([99999])).toEqual([MAX_RATE_BPS]);
    expect(cleanRates([1050.9])).toEqual([1050]);
  });

  it('turns negatives and non-numbers into zero rather than a wild rate', () => {
    expect(cleanRates([-500, Number.NaN, Number.POSITIVE_INFINITY])).toEqual([0, 0, 0]);
  });
});

describe('effectiveTerms', () => {
  it('falls back to the program defaults when the partner has no rule', () => {
    expect(effectiveTerms(DEFAULTS, null)).toEqual({ rates: [1000, 300, 100], monthlyCap: 50000 });
    expect(effectiveTerms(DEFAULTS, undefined)).toEqual({ rates: [1000, 300, 100], monthlyCap: 50000 });
  });

  it('overrides level one only and keeps the defaults below it', () => {
    expect(effectiveTerms(DEFAULTS, { ratesBps: [1500] })).toEqual({
      rates: [1500, 300, 100],
      monthlyCap: 50000
    });
  });

  it('takes the whole list when the partner sets all three levels', () => {
    expect(effectiveTerms(DEFAULTS, { ratesBps: [2000, 800, 200] }).rates).toEqual([2000, 800, 200]);
  });

  it('lets a rule raise or lower the monthly cap', () => {
    expect(effectiveTerms(DEFAULTS, { monthlyCapPoints: 120000 }).monthlyCap).toBe(120000);
    expect(effectiveTerms(DEFAULTS, { monthlyCapPoints: 5000 }).monthlyCap).toBe(5000);
  });

  it('ignores a cap of zero or below and keeps the program cap', () => {
    expect(effectiveTerms(DEFAULTS, { monthlyCapPoints: 0 }).monthlyCap).toBe(50000);
    expect(effectiveTerms(DEFAULTS, { monthlyCapPoints: -10 }).monthlyCap).toBe(50000);
  });

  it('never exceeds the program depth even if a rule asks for more', () => {
    const terms = effectiveTerms(DEFAULTS, { ratesBps: [1000, 300, 100, 50] });
    expect(terms.rates).toHaveLength(3);
    expect(terms.rates).toEqual([1000, 300, 100]);
  });
});
