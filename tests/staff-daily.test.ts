import { describe, expect, it } from 'vitest';
import { cairoDateKey, isDateKey, dailyReportSchema, canReadAllDaily } from '../src/lib/staff-daily';

describe('cairoDateKey', () => {
  it('formats YYYY-MM-DD in Africa/Cairo even around UTC midnight', () => {
    // 2026-12-03 23:30 UTC is already 2026-12-04 01:30 in Cairo
    expect(cairoDateKey(new Date('2026-12-03T23:30:00Z'))).toBe('2026-12-04');
    expect(cairoDateKey(new Date('2026-12-03T12:00:00Z'))).toBe('2026-12-03');
  });
});

describe('isDateKey', () => {
  it('accepts strict keys only', () => {
    expect(isDateKey('2026-12-03')).toBe(true);
    expect(isDateKey('3/12/2026')).toBe(false);
    expect(isDateKey('2026-12-3')).toBe(false);
    expect(isDateKey(null)).toBe(false);
    expect(isDateKey(20261203)).toBe(false);
  });
});

describe('dailyReportSchema', () => {
  it('requires a 10+ char summary', () => {
    expect(dailyReportSchema.safeParse({ summary: 'قصير' }).success).toBe(false);
    expect(dailyReportSchema.safeParse({ summary: 'تابعت تذاكر الدعم وأغلقت ١٢ تذكرة اليوم' }).success).toBe(true);
  });
  it('caps field lengths', () => {
    const long = 'x'.repeat(2001);
    expect(dailyReportSchema.safeParse({ summary: long }).success).toBe(false);
  });
  it('allows empty optional fields', () => {
    const out = dailyReportSchema.parse({ summary: 'يوم عمل عادي بدون مشاكل تذكر' });
    expect(out.issues ?? null).toBeNull();
  });
});

describe('canReadAllDaily', () => {
  it('root always can', () => {
    expect(canReadAllDaily([], true)).toBe(true);
  });
  it('permission holders and oversight departments can', () => {
    expect(canReadAllDaily(['staff.daily.read'], false)).toBe(true);
    expect(canReadAllDaily(['supervisor.read'], false)).toBe(true);
    expect(canReadAllDaily([], false, 'hr_manager')).toBe(true);
    expect(canReadAllDaily([], false, 'management_supervisor')).toBe(true);
  });
  it('ordinary staff cannot', () => {
    expect(canReadAllDaily(['support.read'], false, 'customer_support')).toBe(false);
    expect(canReadAllDaily([], false, null)).toBe(false);
  });
});
