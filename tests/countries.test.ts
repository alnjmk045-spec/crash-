import { describe, it, expect } from 'vitest';
import {
  COUNTRIES,
  normalizeCountry,
  getCountry,
  flagOf,
  countryName,
  countryLabel,
  isCountryMismatch
} from '../src/lib/countries';
import { maskIp, detectCountry } from '../src/lib/geo';

describe('country registry', () => {
  it('has no duplicate codes', () => {
    const codes = COUNTRIES.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('every code is a valid ISO 3166-1 alpha-2 shape', () => {
    for (const c of COUNTRIES) {
      expect(c.code).toMatch(/^[A-Z]{2}$/);
      expect(c.nameEn.length).toBeGreaterThan(1);
      expect(c.nameAr.length).toBeGreaterThan(1);
    }
  });

  it('includes the Arab countries the platform expects', () => {
    for (const code of ['SA', 'AE', 'KW', 'QA', 'BH', 'OM', 'EG', 'JO', 'IQ', 'MA', 'DZ', 'TN', 'LY', 'SD', 'YE', 'PS', 'LB', 'SY']) {
      expect(getCountry(code)?.code).toBe(code);
    }
  });

  it('normalises case and whitespace, rejects junk', () => {
    expect(normalizeCountry(' sa ')).toBe('SA');
    expect(normalizeCountry('ae')).toBe('AE');
    expect(normalizeCountry('ZZ')).toBeNull();
    expect(normalizeCountry('Saudi')).toBeNull();
    expect(normalizeCountry(null)).toBeNull();
    expect(normalizeCountry(42)).toBeNull();
  });
});

describe('flags', () => {
  it('renders the correct regional-indicator emoji', () => {
    expect(flagOf('SA')).toBe('🇸🇦');
    expect(flagOf('ae')).toBe('🇦🇪');
    expect(flagOf('US')).toBe('🇺🇸');
    expect(flagOf('GB')).toBe('🇬🇧');
  });

  it('falls back to a globe for unknown or empty codes', () => {
    expect(flagOf(null)).toBe('🌐');
    expect(flagOf('')).toBe('🌐');
    expect(flagOf('X')).toBe('🌐');
    expect(flagOf('123')).toBe('🌐');
  });

  it('labels a country in both languages', () => {
    expect(countryName('SA', 'ar')).toBe('السعودية');
    expect(countryName('SA', 'en')).toBe('Saudi Arabia');
    expect(countryLabel('SA', 'ar')).toBe('🇸🇦 السعودية');
    expect(countryLabel(null)).toBe('—');
  });
});

describe('declared vs detected country', () => {
  it('flags a real mismatch', () => {
    expect(isCountryMismatch('SA', 'EG')).toBe(true);
    expect(isCountryMismatch('AE', 'US')).toBe(true);
  });

  it('does not flag a match, including case differences', () => {
    expect(isCountryMismatch('SA', 'SA')).toBe(false);
    expect(isCountryMismatch('sa', 'SA')).toBe(false);
  });

  it('never flags when either side is unknown', () => {
    expect(isCountryMismatch(null, 'EG')).toBe(false);
    expect(isCountryMismatch('SA', null)).toBe(false);
    expect(isCountryMismatch(undefined, undefined)).toBe(false);
    expect(isCountryMismatch('ZZ', 'SA')).toBe(false);
  });
});

describe('IP masking', () => {
  it('keeps the network part of an IPv4 address and hides the host', () => {
    expect(maskIp('82.14.33.201')).toBe('82.14.33.x');
    expect(maskIp('10.0.0.1')).toBe('10.0.0.x');
  });

  it('keeps the first three groups of an IPv6 address', () => {
    expect(maskIp('2001:db8:85a3:8d3:1319:8a2e:370:7348')).toBe('2001:db8:85a3::');
  });

  it('returns null for missing or placeholder addresses', () => {
    expect(maskIp(null)).toBeNull();
    expect(maskIp('')).toBeNull();
    expect(maskIp('0.0.0.0')).toBeNull();
    expect(maskIp('::1')).toBeNull();
    expect(maskIp('not-an-ip')).toBeNull();
  });
});

describe('edge header detection', () => {
  const req = (headers: Record<string, string>) => new Request('https://x.test/', { headers });

  it('reads the Vercel country header', () => {
    expect(detectCountry(req({ 'x-vercel-ip-country': 'SA' }))).toBe('SA');
  });

  it('falls back to Cloudflare', () => {
    expect(detectCountry(req({ 'cf-ipcountry': 'EG' }))).toBe('EG');
  });

  it('ignores unknown country values', () => {
    expect(detectCountry(req({ 'x-vercel-ip-country': 'ZZ' }))).toBeNull();
    expect(detectCountry(req({ 'x-vercel-ip-country': 'XX' }))).toBeNull();
  });

  it('returns null when no header is present', () => {
    expect(detectCountry(req({}))).toBeNull();
  });
});
