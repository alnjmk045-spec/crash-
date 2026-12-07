import { describe, expect, it } from 'vitest';
import { SUPPORT_CATEGORIES, SUPPORT_STATUSES, cleanCategory, cleanStatus, cleanSubject } from '@/lib/partner/support';

describe('partner support request', () => {
  it('trims and collapses spaces in a subject', () => {
    expect(cleanSubject('  عمولة   شهر نوفمبر  ')).toBe('عمولة شهر نوفمبر');
  });

  it('refuses a subject too short to mean anything', () => {
    expect(() => cleanSubject('اب')).toThrow();
  });

  it('refuses a subject longer than the field allows', () => {
    expect(() => cleanSubject('x'.repeat(121))).toThrow();
  });

  it('falls back to other for an unknown category', () => {
    expect(cleanCategory('account')).toBe('account');
    expect(cleanCategory('anything-else')).toBe('other');
    expect(cleanCategory('')).toBe('other');
  });

  it('refuses a status it does not publish', () => {
    expect(cleanStatus('OPEN')).toBe('OPEN');
    expect(cleanStatus('CLOSED')).toBe('CLOSED');
    expect(() => cleanStatus('DONE')).toThrow();
  });

  it('offers only the four states the desk works with', () => {
    expect(SUPPORT_STATUSES.map((s) => s.id)).toEqual(['OPEN', 'REVIEW', 'RESOLVED', 'CLOSED']);
    expect(SUPPORT_CATEGORIES).toHaveLength(5);
  });
});
