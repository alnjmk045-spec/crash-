import { describe, expect, it } from 'vitest';
import { whiteLabelSchema } from '../src/app/api/white-label/route';

describe('white-label enquiry', () => {
  it('accepts a minimal enquiry and keeps empty optionals', () => {
    const parsed = whiteLabelSchema.parse({ brand: 'نادي النجوم', ownerName: 'أحمد', phone: '01000000000', email: '', message: '' });
    expect(parsed.brand).toBe('نادي النجوم');
    expect(parsed.phone).toBe('01000000000');
    expect(parsed.email).toBe('');
  });

  it('rejects a missing brand or phone', () => {
    expect(() => whiteLabelSchema.parse({ ownerName: 'أحمد', phone: '01000000000' })).toThrow();
    expect(() => whiteLabelSchema.parse({ brand: 'نادي', ownerName: 'أحمد' })).toThrow();
  });

  it('rejects a malformed email when one is given', () => {
    expect(() => whiteLabelSchema.parse({ brand: 'نادي', ownerName: 'أحمد', phone: '01000000000', email: 'not-an-email' })).toThrow();
  });

  it('caps the free-text fields so a lead cannot carry a payload', () => {
    expect(() =>
      whiteLabelSchema.parse({ brand: 'نادي', ownerName: 'أحمد', phone: '01000000000', message: 'x'.repeat(601) })
    ).toThrow();
  });
});
