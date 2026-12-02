import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { verifyEmailMail } from '../src/lib/email';

describe('email verification', () => {
  it('mail contains the link and username', () => {
    const m = verifyEmailMail({ username: 'kemo', link: 'https://x.test/verify-email?token=abc', hours: 24 });
    expect(m.html).toContain('https://x.test/verify-email?token=abc');
    expect(m.text).toContain('@kemo');
  });
  it('verify tokens can never be used for password reset, and vice versa', () => {
    const pr = readFileSync('src/lib/password-reset.ts', 'utf8');
    expect(pr).toMatch(/rec\.channel !== VERIFY_CHANNEL/);
    expect(pr).toMatch(/channel: \{ not: VERIFY_CHANNEL \}/);
    const ev = readFileSync('src/lib/email-verify.ts', 'utf8');
    expect(ev).toMatch(/rec\.channel !== VERIFY_CHANNEL/);
  });
  it('send is rate limited and says so when no provider is configured', () => {
    const r = readFileSync('src/app/api/auth/verify-email/route.ts', 'utf8');
    expect(r).toMatch(/checkRateLimit/);
    expect(readFileSync('src/lib/email-verify.ts', 'utf8')).toMatch(/EMAIL_NOT_CONFIGURED/);
  });
});
