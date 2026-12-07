import { describe, expect, it } from 'vitest';
import { RESERVED_CODES, normalizeCode, validateInviteCode } from '@/lib/partner/codes';
import { dayKey, dayKeys, emptySeries, foldIntoSeries, seriesTotals } from '@/lib/partner/stats';

describe('invite codes', () => {
  it('normalizes what people type', () => {
    expect(normalizeCode('  kemo-tiktok ')).toBe('KEMO-TIKTOK');
    expect(normalizeCode('kemo tiktok')).toBe('KEMOTIKTOK');
    expect(normalizeCode('kemo_1!')).toBe('KEMO1');
  });

  it('accepts a sane code', () => {
    const check = validateInviteCode('kemo-tiktok');
    expect(check).toEqual({ ok: true, code: 'KEMO-TIKTOK' });
  });

  it('refuses short, long, reserved and malformed codes', () => {
    expect(validateInviteCode('ab').ok).toBe(false);
    expect(validateInviteCode('a'.repeat(17)).ok).toBe(false);
    expect(validateInviteCode('-kemo').ok).toBe(false);
    expect(validateInviteCode('kemo-').ok).toBe(false);
    for (const reserved of RESERVED_CODES) {
      expect(validateInviteCode(reserved.toLowerCase()).ok).toBe(false);
    }
  });

  it('refuses a code that normalizes to nothing usable', () => {
    expect(validateInviteCode('!!!').ok).toBe(false);
  });
});

describe('partner daily stats', () => {
  const now = new Date('2026-12-07T10:00:00.000Z');

  it('builds a contiguous run of days ending today', () => {
    const keys = dayKeys(3, now);
    expect(keys).toEqual(['2026-12-05', '2026-12-06', '2026-12-07']);
    expect(dayKeys(7, now)).toHaveLength(7);
  });

  it('clamps the range instead of trusting the caller', () => {
    expect(dayKeys(0, now)).toHaveLength(1);
    expect(dayKeys(5000, now)).toHaveLength(90);
  });

  it('starts every bucket at zero', () => {
    const series = emptySeries(2, now);
    expect(seriesTotals(series)).toEqual({ clicks: 0, signups: 0, commissionPoints: 0 });
  });

  it('folds rows into the right day and drops rows outside the window', () => {
    const series = emptySeries(2, now);
    foldIntoSeries(series, [
      { at: new Date('2026-12-07T01:00:00.000Z'), kind: 'click' },
      { at: new Date('2026-12-07T02:00:00.000Z'), kind: 'click' },
      { at: new Date('2026-12-07T02:00:00.000Z'), kind: 'signup' },
      { at: new Date('2026-12-06T23:00:00.000Z'), kind: 'commission', points: 120 },
      { at: new Date('2026-11-01T00:00:00.000Z'), kind: 'click' }
    ]);
    expect(series[1]).toEqual({ date: '2026-12-07', clicks: 2, signups: 1, commissionPoints: 0 });
    expect(series[0]).toEqual({ date: '2026-12-06', clicks: 0, signups: 0, commissionPoints: 120 });
    expect(seriesTotals(series)).toEqual({ clicks: 2, signups: 1, commissionPoints: 120 });
  });

  it('keys days in UTC so a Cairo evening stays on the same day', () => {
    expect(dayKey(new Date('2026-12-07T21:30:00.000Z'))).toBe('2026-12-07');
  });
});
