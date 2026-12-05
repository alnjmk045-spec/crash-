import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { classifySignIn, deviceSignature, signInAlertCopy } from '../src/lib/security-alerts';
import {
  COMMON_PASSWORDS,
  MIN_PASSWORD_LENGTH,
  checkPassword,
  passwordProblemMessage,
  scorePassword
} from '../src/lib/password-policy';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('new-device and new-country sign-in alerts', () => {
  const chromeWindows = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
  const chromeAndroid = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';
  const safariIphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15';

  it('reduces a user agent to a browser and platform, ignoring versions', () => {
    expect(deviceSignature(chromeWindows)).toBe('chrome|windows');
    expect(deviceSignature(chromeAndroid)).toBe('chrome|android');
    expect(deviceSignature(safariIphone)).toBe('safari|ios');
    expect(deviceSignature(null)).toBe('unknown');
    const newer = chromeWindows.replace('Chrome/120.0', 'Chrome/131.0');
    expect(deviceSignature(newer)).toBe(deviceSignature(chromeWindows));
  });

  it('stays quiet on a brand-new account with no history', () => {
    expect(classifySignIn({ priorSessions: [], userAgent: chromeWindows, country: 'EG' }).alert).toBe(false);
    expect(classifySignIn({ priorSessions: [], userAgent: chromeWindows, country: 'EG' }).reason).toBe('first-sign-in');
  });

  it('stays quiet when the same device signs in again from the same country', () => {
    const prior = [{ userAgent: chromeWindows, country: 'EG' }];
    const r = classifySignIn({ priorSessions: prior, userAgent: chromeWindows, country: 'EG' });
    expect(r.alert).toBe(false);
    expect(r.reason).toBe('known-device');
  });

  it('does not cry wolf for a new IP in the same country (same device)', () => {
    // IP is deliberately not an input: only the device and the country decide.
    const prior = [{ userAgent: chromeAndroid, country: 'EG' }, { userAgent: chromeAndroid, country: 'EG' }];
    expect(classifySignIn({ priorSessions: prior, userAgent: chromeAndroid, country: 'EG' }).alert).toBe(false);
  });

  it('alerts on a device this account has never used', () => {
    const prior = [{ userAgent: chromeWindows, country: 'EG' }];
    const r = classifySignIn({ priorSessions: prior, userAgent: safariIphone, country: 'EG' });
    expect(r.alert).toBe(true);
    expect(r.reason).toBe('new-device');
  });

  it('alerts on a new country even when the device is familiar', () => {
    const prior = [{ userAgent: chromeWindows, country: 'EG' }];
    const r = classifySignIn({ priorSessions: prior, userAgent: chromeWindows, country: 'AE' });
    expect(r.alert).toBe(true);
    expect(r.reason).toBe('new-country');
  });

  it('does not guess a country when the account has never had one recorded', () => {
    const prior = [{ userAgent: chromeWindows, country: null }];
    const r = classifySignIn({ priorSessions: prior, userAgent: chromeWindows, country: 'EG' });
    expect(r.alert).toBe(false);
  });

  it('writes the alert in both languages and names the device', () => {
    const copy = signInAlertCopy('new-device', 'chrome|android', 'EG');
    expect(copy.ar).toContain('جهاز جديد');
    expect(copy.en).toContain('new device');
    expect(copy.ar).toContain('chrome');
    const country = signInAlertCopy('new-country', 'chrome|android', 'AE');
    expect(country.en).toContain('new country');
    expect(country.en).toContain('AE');
  });

  it('is wired into the login route before the new session is recorded', () => {
    const login = src('app/api/auth/login/route.ts');
    expect(login).toContain('classifySignIn');
    expect(login).toContain('signInAlertCopy');
    expect(login).toContain("link: '/account/security/devices'");
    const alertAt = login.indexOf('classifySignIn');
    const sessionAt = login.indexOf('await recordLoginSession');
    expect(alertAt).toBeGreaterThan(0);
    expect(alertAt).toBeLessThan(sessionAt);
  });
});

describe('password strength at the point of change', () => {
  it('keeps the existing minimum instead of raising it', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(8);
    expect(checkPassword('Tq7-mint', { username: 'someone' }).ok).toBe(true);
  });

  it('refuses short passwords', () => {
    const r = checkPassword('abc123');
    expect(r.ok).toBe(false);
    expect(r.problems).toContain('TOO_SHORT');
  });

  it('refuses the usual suspects, including punctuation variants', () => {
    for (const pw of ['password', 'password123', 'P@ssw0rd', '123456789', 'qwerty123', 'iloveyou']) {
      expect(checkPassword(pw).problems, pw).toContain('COMMON');
    }
  });

  it('refuses one repeated character and straight runs', () => {
    expect(checkPassword('aaaaaaaa').problems).toContain('REPEATED');
    expect(checkPassword('12345678').problems).toContain('SEQUENTIAL');
    expect(checkPassword('abcdefgh').problems).toContain('SEQUENTIAL');
    expect(checkPassword('qwertyui').problems).toContain('SEQUENTIAL');
  });

  it('refuses a password built from the handle or the email local part', () => {
    expect(checkPassword('kareem-2026', { username: 'kareem' }).problems).toContain('CONTAINS_IDENTITY');
    expect(checkPassword('support.fortress99', { email: 'support.fortress@gmail.com' }).problems).toContain('CONTAINS_IDENTITY');
  });

  it('accepts a long, unrelated passphrase and scores it high', () => {
    const r = checkPassword('gold-Crest-42-whale', { username: 'kareem', email: 'k@example.com' });
    expect(r.ok).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(3);
  });

  it('scores a failing password zero', () => {
    expect(scorePassword('password', ['COMMON'])).toBe(0);
  });

  it('explains every problem in both languages', () => {
    for (const p of ['TOO_SHORT', 'COMMON', 'REPEATED', 'SEQUENTIAL', 'CONTAINS_IDENTITY', 'TOO_LONG'] as const) {
      expect(passwordProblemMessage(p, 'ar').length).toBeGreaterThan(3);
      expect(passwordProblemMessage(p, 'en').length).toBeGreaterThan(3);
    }
  });

  it('ships a list that is actually a rejection list, not a dictionary', () => {
    expect(COMMON_PASSWORDS.length).toBeGreaterThan(50);
    expect(COMMON_PASSWORDS.length).toBeLessThan(300);
    expect(COMMON_PASSWORDS).toContain('password123');
    expect(COMMON_PASSWORDS.every((p) => p === p.toLowerCase())).toBe(true);
  });

  it('is enforced on register, on password change and on reset', () => {
    for (const route of ['app/api/auth/register/route.ts', 'app/api/auth/change-password/route.ts', 'app/api/auth/reset-password/route.ts']) {
      expect(src(route), route).toContain('checkPassword');
    }
  });
});

describe('a password change ends the other sessions', () => {
  it('the change-password route revokes every other session', () => {
    const code = src('app/api/auth/change-password/route.ts');
    expect(code).toContain('revokeAllOtherSessions');
    expect(code).toContain('SESSION_COOKIE');
    expect(code).toContain('sessionsRevoked');
  });

  it('the reset route revokes sessions too', () => {
    expect(src('app/api/auth/reset-password/route.ts')).toContain('revokeAllOtherSessions');
  });
});

describe('the member security posture panel', () => {
  const panel = src('components/account/SecurityPosture.tsx');

  it('reads only real values and says so when there are none', () => {
    expect(panel).toContain('No sign-in recorded');
    expect(panel).toContain('No sessions');
    expect(panel).toContain('Security posture');
  });

  it('is rendered on the security page from live counts', () => {
    const page = src('app/account/security/page.tsx');
    expect(page).toContain('<SecurityPosture');
    expect(page).toContain('loginSession.count');
    expect(page).toContain('loginEvent.count');
    expect(page).toContain('accountDeletionRequest.findUnique');
  });
});
