import { describe, expect, it } from 'vitest';
import { monthStart, nextMonthStart, termsAt, versionInForce } from '@/lib/partner/terms-schedule';

const at = (iso: string) => new Date(iso);

describe('when a terms change starts to apply', () => {
  it('is the first day of the following month, never the month already running', () => {
    // Cairo is UTC+2 in winter, so midnight on 1 January is 22:00 UTC on 31 December.
    expect(nextMonthStart(at('2026-12-08T10:00:00Z')).toISOString()).toBe('2026-12-31T22:00:00.000Z');
    // 21:59 UTC on 31 December is 23:59 in Cairo: still December, so January is next.
    expect(nextMonthStart(at('2026-12-31T21:59:00Z')).toISOString()).toBe('2026-12-31T22:00:00.000Z');
    // 23:30 UTC on 31 December is already 01:30 on 1 January in Cairo, so the next month is February.
    expect(nextMonthStart(at('2026-12-31T23:30:00Z')).toISOString()).toBe('2027-01-31T22:00:00.000Z');
  });

  it('starts the month at Cairo midnight on the first, every month of the year', () => {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      hourCycle: 'h23',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
    for (let m = 1; m <= 12; m++) {
      const start = monthStart(new Date(Date.UTC(2027, m - 1, 15, 12)));
      const parts = fmt.formatToParts(start);
      const get = (t: string) => parts.find((p) => p.type === t)?.value;
      expect([get('month'), get('day'), get('hour'), get('minute')]).toEqual([
        String(m).padStart(2, '0'),
        '01',
        '00',
        '00'
      ]);
    }
  });

  it('hands accrual a stamp that turns over at Cairo midnight', () => {
    const stamp = nextMonthStart(at('2026-12-08T10:00:00Z'));
    const rows = [{ effectiveFrom: stamp, ratesBps: [1200], monthlyCapPoints: 80_000 }];
    expect(versionInForce(rows, at('2026-12-31T21:59:59Z'))).toBeNull();
    expect(versionInForce(rows, at('2026-12-31T22:00:00Z'))?.monthlyCapPoints).toBe(80_000);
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
