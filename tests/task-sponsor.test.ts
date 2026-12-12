import { describe, expect, it } from 'vitest';
import {
  SPONSOR_NAME_MAX,
  SponsorError,
  normalizeSponsorName,
  normalizeSponsorUrl,
  sponsorBadge,
  validateSponsorForWrite
} from '../src/lib/task-sponsor';

describe('sponsored tasks', () => {
  it('keeps a normal sponsor and its link', () => {
    const row = validateSponsorForWrite({ name: '  نادي   القاهرة ', url: 'https://example.com/offer', logoUrl: 'https://cdn.example.com/logo.png' });
    expect(row).toEqual({ name: 'نادي القاهرة', url: 'https://example.com/offer', logoUrl: 'https://cdn.example.com/logo.png' });
    expect(sponsorBadge({ sponsorName: row.name, sponsorUrl: row.url, sponsorLogoUrl: row.logoUrl })).toEqual({
      name: 'نادي القاهرة',
      url: 'https://example.com/offer',
      logoUrl: 'https://cdn.example.com/logo.png'
    });
  });

  it('treats empty fields as no sponsor at all', () => {
    expect(validateSponsorForWrite({ name: '   ', url: '', logoUrl: null })).toEqual({ name: null, url: null, logoUrl: null });
    expect(sponsorBadge({ sponsorName: '', sponsorUrl: 'https://example.com' })).toBeNull();
    expect(sponsorBadge({ sponsorName: null })).toBeNull();
  });

  it('refuses a name that is too long instead of cutting it', () => {
    const long = 'ا'.repeat(SPONSOR_NAME_MAX + 1);
    expect(() => validateSponsorForWrite({ name: long })).toThrow(SponsorError);
    // A stored value that is too long still renders, cut, rather than breaking the list.
    expect(sponsorBadge({ sponsorName: long })?.name).toHaveLength(SPONSOR_NAME_MAX);
  });

  it('refuses anything that is not an absolute http(s) link', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'example.com', '/offers', 'mailto:a@b.com']) {
      expect(() => validateSponsorForWrite({ url: bad })).toThrow(SponsorError);
      expect(() => validateSponsorForWrite({ logoUrl: bad })).toThrow(SponsorError);
      // And a bad stored value never becomes an href.
      expect(normalizeSponsorUrl(bad)).toBeNull();
      expect(sponsorBadge({ sponsorName: 'راعي', sponsorUrl: bad })?.url).toBeNull();
    }
  });

  it('names are trimmed and inner runs of space collapse', () => {
    expect(normalizeSponsorName('  اتنين   مسافات ')).toBe('اتنين مسافات');
    expect(normalizeSponsorName(undefined)).toBeNull();
  });
});
