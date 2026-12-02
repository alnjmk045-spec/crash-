import { describe, it, expect } from 'vitest';
import { isBlockedCrossSite } from '../src/lib/csrf';

describe('cross-site guard', () => {
  it('blocks cross-site mutating API calls', () => {
    expect(isBlockedCrossSite('POST', '/api/wallet/transfer', 'cross-site')).toBe(true);
    expect(isBlockedCrossSite('DELETE', '/api/videos/1', 'cross-site')).toBe(true);
  });
  it('allows same-origin, same-site, native (no header) and reads', () => {
    expect(isBlockedCrossSite('POST', '/api/auth/login', 'same-origin')).toBe(false);
    expect(isBlockedCrossSite('POST', '/api/auth/login', 'same-site')).toBe(false);
    expect(isBlockedCrossSite('POST', '/api/auth/login', null)).toBe(false);
    expect(isBlockedCrossSite('GET', '/api/feed', 'cross-site')).toBe(false);
  });
  it('lets webhooks through', () => {
    expect(isBlockedCrossSite('POST', '/api/telegram/webhook', 'cross-site')).toBe(false);
    expect(isBlockedCrossSite('POST', '/api/ads/rewarded/ssv', 'cross-site')).toBe(false);
  });
});
