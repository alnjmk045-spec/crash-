import { describe, expect, it } from 'vitest';
import { money } from '../src/lib/client';

describe('money', () => {
  it('keeps the default en-US formatting for existing callers', () => {
    expect(money(123450, 'EGP')).toBe('EGP 1,234.50');
  });
  it('renders EGP in the local Arabic format when asked', () => {
    expect(money(123450, 'EGP', 'ar-EG')).toContain('ج.م.');
  });
  it('divides cents into units', () => {
    expect(money(99, 'USD')).toBe('$0.99');
  });
});
