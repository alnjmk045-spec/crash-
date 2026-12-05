import { describe, expect, it } from 'vitest';
import { DOWN_AFTER_PROVIDER_ERRORS, describeProviderErrors, maskKey, overallStatus } from '../src/lib/health';

describe('health console helpers', () => {
  it('reads ok when nothing failed', () => {
    expect(overallStatus({ providerErrors: 0, telegramFailures: 0, aiError: false, rateLimitedKeys: 12 })).toBe('ok');
  });

  it('warns on any single failure', () => {
    expect(overallStatus({ providerErrors: 1, telegramFailures: 0, aiError: false, rateLimitedKeys: 0 })).toBe('warn');
    expect(overallStatus({ providerErrors: 0, telegramFailures: 3, aiError: false, rateLimitedKeys: 0 })).toBe('warn');
    expect(overallStatus({ providerErrors: 0, telegramFailures: 0, aiError: true, rateLimitedKeys: 0 })).toBe('warn');
  });

  it('goes down only when provider errors pile up', () => {
    expect(
      overallStatus({ providerErrors: DOWN_AFTER_PROVIDER_ERRORS, telegramFailures: 0, aiError: false, rateLimitedKeys: 0 })
    ).toBe('down');
    expect(
      overallStatus({ providerErrors: DOWN_AFTER_PROVIDER_ERRORS - 1, telegramFailures: 0, aiError: false, rateLimitedKeys: 0 })
    ).toBe('warn');
  });

  it('masks rate-limit keys so they cannot leak an address or id', () => {
    const masked = maskKey('login:82.14.33.19');
    expect(masked).toBe('login:…3.19');
    expect(masked).not.toContain('82.14');
    expect(maskKey('abc')).toBe('…');
    expect(maskKey('')).toBe('…');
  });

  it('words the provider error line by severity', () => {
    expect(describeProviderErrors(0)).toContain('لا أخطاء');
    expect(describeProviderErrors(3)).toContain('3');
    expect(describeProviderErrors(DOWN_AFTER_PROVIDER_ERRORS)).toContain('تدخلاً');
  });
});
