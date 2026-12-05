import { describe, expect, it } from 'vitest';
import { REAL_MEMBER_EMAIL, SEED_EMAIL_DOMAIN, isSeedEmail } from '../src/lib/seed-accounts';

describe('seed accounts', () => {
  it('recognises the demo creators and the fan fixtures', () => {
    expect(isSeedEmail('layla@fortress.local')).toBe(true);
    expect(isSeedEmail('omar@fortress.local')).toBe(true);
    expect(isSeedEmail('sara@fortress.local')).toBe(true);
    expect(isSeedEmail('fan_000123@followers.fortress.local')).toBe(true);
    expect(isSeedEmail('staff_content_review@fortress.local')).toBe(true);
  });

  it('keeps real addresses', () => {
    expect(isSeedEmail('kareem@example.com')).toBe(false);
    expect(isSeedEmail('someone@fortress.local.example.com')).toBe(false);
    expect(isSeedEmail('')).toBe(false);
    expect(isSeedEmail(null)).toBe(false);
  });

  it('matches case and surrounding space', () => {
    expect(isSeedEmail('  LAYLA@Fortress.Local ')).toBe(true);
  });

  it('exposes a filter that excludes the whole domain', () => {
    expect(REAL_MEMBER_EMAIL).toEqual({ not: { endsWith: SEED_EMAIL_DOMAIN } });
  });
});
