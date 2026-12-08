import { describe, expect, it } from 'vitest';
import { monthStart, nextMonthStart, termsAt, versionInForce } from '@/lib/partner/terms-schedule';

const at = (iso: string) => new Date(iso);

describe('when a terms change starts to apply', () => {
  it('is the first day of the following month, never the month already running', () => {
    expect(nextMonthStart(at('2026-12-08T10:00:00')).toISOString()).toBe(at('2027-01-01T00:00:00').toISOString());
    expect(nextMonthStart(at('2026-12-31T23:59:00')).toISOString()).toBe(at('2027-01-01T00:00:00').toISOString());
    expect(nextMonthStart(at('2027-01-01T00:00:00')).toISOString()).toBe(at('2027-02-01T00:00:00').toISOString());
  });

  it('starts the month at midnight on the first', () => {
    const start = monthStart(at('2026-12-08T10:00:00'));
    expect(start.getDate()).toBe(1);
    expect(start.getHours()).toBe(0);
    expect(start.getMonth()).toBe(11);
  });
});

describe('which version was in force', () => {
  const versions = [
    { effectiveFrom: at('2026-11-01T00:00:00'), ratesBps: [1000, 300, 100], monthlyCapPoints: 50_000 },
    { effectiveFrom: at('2027-01-01T00:00:00'), ratesBps: [1200, 400, 100], monthlyCapPoints: 80_000 }
  ];

  it('picks the newest version that had already started', () => {
    expect(versionInForce(versions, at('2026-12-20T00:00:00'))?.monthlyCapPoints).toBe(50_000);
    expect(versionInForce(versions, at('2027-02-02T00:00:00'))?.monthlyCapPoints).toBe(80_000);
  });

  it('is nothing before the first version, so the caller falls back', () => {
    expect(versionInForce(versions, at('2026-10-31T23:59:59'))).toBeNull();
  });
});

describe('terms for an earning', () => {
  const programVersions = [
    { effectiveFrom: at('2026-11-01T00:00:00'), ratesBps: [1000, 300, 100], monthlyCapPoints: 50_000 },
    { effectiveFrom: at('2027-01-01T00:00:00'), ratesBps: [1200, 400, 100], monthlyCapPoints: 80_000 }
  ];
  const fallback = { rates: [1000, 300, 100], monthlyCap: 50_000 };

  it('reads the version in force at the earning, not the newest one', () => {
    const december = termsAt({ at: at('2026-12-15T12:00:00'), partnerVersions: [], programVersions, fallback });
    expect(december.rates).toEqual([1000, 300, 100]);
    expect(december.monthlyCap).toBe(50_000);

    const january = termsAt({ at: at('2027-01-15T12:00:00'), partnerVersions: [], programVersions, fallback });
    expect(january.rates).toEqual([1200, 400, 100]);
    expect(january.monthlyCap).toBe(80_000);
  });

  it('lets a partner rule override level one and keep the program rate below it', () => {
    const partnerVersions = [
      { effectiveFrom: at('2026-12-01T00:00:00'), ratesBps: [2000], monthlyCapPoints: null }
    ];
    const terms = termsAt({ at: at('2026-12-15T00:00:00'), partnerVersions, programVersions, fallback });
    expect(terms.rates).toEqual([2000, 300, 100]);
    expect(terms.monthlyCap).toBe(50_000);
  });

  it('falls back to the live settings when no version has ever been written', () => {
    const terms = termsAt({ at: at('2026-12-15T00:00:00'), partnerVersions: [], programVersions: [], fallback });
    expect(terms.rates).toEqual([1000, 300, 100]);
    expect(terms.monthlyCap).toBe(50_000);
  });
});
