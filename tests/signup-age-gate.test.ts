import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  ageInYears,
  declaredAge,
  parseBirthDate,
  UNDER_AGE_CONFIRM_MESSAGE,
  UNDER_AGE_MESSAGE
} from '../src/lib/age';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');
const now = new Date('2026-12-25T12:00:00.000Z');

describe('18+ gate: the declared date decides', () => {
  it('accepts a date that puts the member at 18 or older', () => {
    const r = declaredAge('2000-05-10', now);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.age).toBe(26);
  });

  it('accepts someone on their 18th birthday, not the day before', () => {
    expect(declaredAge('2008-12-25', now).ok).toBe(true);
    expect(declaredAge('2008-12-26', now).ok).toBe(false);
  });

  it('refuses an under-18 date with the rule in Arabic', () => {
    const r = declaredAge('2012-04-17', now);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe('UNDER_AGE');
      expect(r.message).toBe(UNDER_AGE_MESSAGE);
      expect(r.message).toContain('18');
    }
  });

  it('refuses dates that are not real days', () => {
    for (const bad of ['2024-02-31', '1995-13-01', '1995-00-10', 'not-a-date', '17/04/1995']) {
      const r = declaredAge(bad, now);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.code).toBe('INVALID_DOB');
    }
  });

  it('refuses a date in the future or beyond a human lifespan', () => {
    expect(declaredAge('2030-01-01', now).ok).toBe(false);
    expect(declaredAge('1850-01-01', now).ok).toBe(false);
  });

  it('parses and ages a plain YYYY-MM-DD', () => {
    expect(parseBirthDate('1995-04-17')?.toISOString()).toBe('1995-04-17T00:00:00.000Z');
    expect(ageInYears(new Date('1995-04-17T00:00:00.000Z'), now)).toBe(31);
  });
});

describe('18+ gate: one refusal, used everywhere', () => {
  it('signup refuses with the shared sentence', () => {
    const route = src('app/api/auth/register/route.ts');
    expect(route).toContain('UNDER_AGE_MESSAGE');
    expect(route).toContain("'UNDER_AGE'");
  });

  it('keeps the confirmation refusal on the same rule, with its own tail', () => {
    expect(UNDER_AGE_CONFIRM_MESSAGE.startsWith('إنشاء الحساب متاح لمن عمره 18 عامًا أو أكثر.')).toBe(true);
    // A signed-in member must not be told their account could not be created.
    expect(UNDER_AGE_CONFIRM_MESSAGE).not.toContain('فمش ممكن ننشئ الحساب');
  });

  it('the picker keeps a partial choice instead of clearing it', () => {
    const picker = src('components/DobPicker.tsx');
    // Each select holds its own state; deriving them from the parent's complete
    // date dropped the first two choices and left the field unusable.
    expect(picker).toContain("useState(() => (value ? value.slice(0, 4) : ''))");
    expect(picker).toContain('emit(year, month, e.target.value)');
    expect(picker).toContain('emit(year, e.target.value, day)');
    expect(picker).toContain('emit(e.target.value, month, day)');
  });

  it('the date field is the same picker on signup and on the confirmation', () => {
    expect(src('app/register/page.tsx')).toContain("from '@/components/DobPicker'");
    expect(src('app/age-confirm/page.tsx')).toContain("from '@/components/DobPicker'");
    // The browser-locale placeholder is gone from the Arabic form.
    expect(src('app/register/page.tsx')).not.toContain('mm/dd/yyyy');
  });
});

describe('18+ gate: the one-time confirmation asks, it does not lock out', () => {
  const page = src('app/age-confirm/page.tsx');

  it('offers a way past the prompt', () => {
    expect(page).toContain('مش دلوقتي');
    expect(page).toContain('href="/"');
  });

  it('is triggered by login only when the account has no date', () => {
    expect(src('app/api/auth/login/route.ts')).toContain('needsAgeConfirmation: !user.dateOfBirth');
    expect(src('app/login/page.tsx')).toContain("'/age-confirm'");
  });

  it('stores the date and the moment of confirmation, and nothing else', () => {
    const route = src('app/api/account/age-confirmation/route.ts');
    expect(route).toContain('dateOfBirth: declared.date');
    expect(route).toContain('ageConfirmedAt: new Date()');
    // No balance, no status, no deletion, no invented date.
    expect(route).not.toContain('pointsBalance');
    expect(route).not.toContain('status:');
    expect(route).not.toMatch(/delete(Many)?\(/);
  });

  it('never rewrites a date that is already declared', () => {
    const route = src('app/api/account/age-confirmation/route.ts');
    expect(route).toContain('if (me.dateOfBirth) return ok({ confirmed: true, alreadyConfirmed: true });');
  });

  it('refuses an under-18 date instead of storing it', () => {
    const route = src('app/api/account/age-confirmation/route.ts');
    expect(route).toContain('declaredAge(body.dateOfBirth)');
    expect(route).toContain('UNDER_AGE_CONFIRM_MESSAGE');
  });
});

describe('privacy: no full IP in any table of ours', () => {
  it('the rate limiter hashes the address into the counter key', () => {
    const rl = src('lib/rate-limit.ts');
    expect(rl).toContain('export function ipKey');
    expect(rl).toContain('hashIp(ip)');
  });

  it('no rate-limit key interpolates a raw address', () => {
    const files = [
      'app/api/advertise/route.ts',
      'app/api/club/auth/login/route.ts',
      'app/api/club/agent/auth/login/route.ts',
      'app/api/auth/forgot-password/route.ts',
      'app/api/auth/register/route.ts',
      'app/api/auth/login/route.ts',
      'app/api/auth/reset-password/route.ts',
      'app/api/auth/verify-email/confirm/route.ts',
      'app/api/ads/event/route.ts'
    ];
    for (const f of files) {
      const body = src(f);
      expect(body).toMatch(/ipKey\(/);
      expect(body).not.toMatch(/checkRateLimit\(`[^`]*\$\{ip\}/);
      expect(body).not.toMatch(/checkRateLimit\(`[^`]*\$\{clientIp\(req\)\}/);
    }
  });
});

describe('privacy page: it names only what runs', () => {
  const page = src('app/privacy/page.tsx');

  it('keeps AdSense behind a conditional and names Adsterra', () => {
    expect(page).toContain('Adsterra');
    expect(page).toContain('لما نفعّلها');
    expect(page).not.toMatch(/ومنها <strong>Google AdSense<\/strong>/);
  });

  it('describes the birth date, the club and the 14-day window', () => {
    expect(page).toContain('تاريخ الميلاد');
    expect(page).toContain('الكلَب');
    expect(page).toContain('14 يوم');
    expect(page).not.toContain('دون 13');
  });
});
