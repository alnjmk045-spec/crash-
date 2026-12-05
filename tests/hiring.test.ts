import { describe, expect, it } from 'vitest';
import { parseAge, parsePhone, parseName, parseExperience, parseCvUrl, normalizeDigits, splitLines, toE164, waDigits, phoneDisplay, telegramHandle } from '../src/lib/jobs';
import { DEPARTMENTS, hasPermission } from '../src/lib/rbac';

describe('hiring answers', () => {
  it('parses ages incl. Arabic digits and rejects out of range', () => {
    expect(parseAge('٢٤')).toEqual({ ok: true, value: 24 });
    expect(parseAge('15').ok).toBe(false);
    expect(parseAge('71').ok).toBe(false);
    expect(parseAge('abc').ok).toBe(false);
    expect(parseAge('24 سنة').ok).toBe(false);
  });
  it('validates phones', () => {
    expect(parsePhone('0101 234 5678')).toEqual({ ok: true, value: '01012345678' });
    expect(parsePhone('+20 101-234-5678')).toEqual({ ok: true, value: '+201012345678' });
    expect(parsePhone('٠١٠١٢٣٤٥٦٧٨')).toEqual({ ok: true, value: '01012345678' });
    expect(parsePhone('123').ok).toBe(false);
    expect(parsePhone('hello').ok).toBe(false);
  });
  it('validates name, experience and CV link', () => {
    expect(parseName(' ك ').ok).toBe(false);
    expect(parseName('كريم  محمد')).toEqual({ ok: true, value: 'كريم محمد' });
    expect(parseName('http://x.co').ok).toBe(false);
    expect(parseExperience('abc').ok).toBe(false);
    expect(parseCvUrl('javascript:alert(1)').ok).toBe(false);
    expect(parseCvUrl('https://drive.google.com/x').ok).toBe(true);
  });
  it('helpers', () => {
    expect(normalizeDigits('٠١٢')).toBe('012');
    expect(splitLines('a\n\n b \r\nc')).toEqual(['a', 'b', 'c']);
  });
});

describe('applicant contact links', () => {
  it('turns Egyptian mobiles into E.164', () => {
    expect(toE164('01220787433')).toBe('+201220787433');
    expect(toE164('0122 078 7433')).toBe('+201220787433');
    expect(toE164('0101-234-5678')).toBe('+201012345678');
    expect(toE164('٠١٠١٢٣٤٥٦٧٨')).toBe('+201012345678');
    expect(toE164('+20 101 234 5678')).toBe('+201012345678');
    expect(toE164('201012345678')).toBe('+201012345678');
    expect(toE164('00201012345678')).toBe('+201012345678');
    expect(toE164('1012345678')).toBe('+201012345678');
  });
  it('never re-guesses a number that already carries a country code', () => {
    expect(toE164('+15551234567')).toBe('+15551234567');
    expect(toE164('+447700900123')).toBe('+447700900123');
  });
  it('returns null instead of a broken link for anything that is not an Egyptian mobile', () => {
    expect(toE164('')).toBeNull();
    expect(toE164('0101234567')).toBeNull();
    expect(toE164('12345678901')).toBeNull();
    expect(toE164('hello')).toBeNull();
    expect(waDigits('0101234567')).toBeNull();
    expect(waDigits('01220787433')).toBe('201220787433');
  });
  it('shows the local form to staff and leaves foreign numbers alone', () => {
    expect(phoneDisplay('+201220787433')).toBe('01220787433');
    expect(phoneDisplay('01220787433')).toBe('01220787433');
    expect(phoneDisplay('+15551234567')).toBe('+15551234567');
    expect(phoneDisplay('0101234567')).toBe('0101234567');
  });
  it('accepts a telegram handle with or without the @, and rejects junk', () => {
    expect(telegramHandle('@lp_t2')).toBe('lp_t2');
    expect(telegramHandle('lp_t2')).toBe('lp_t2');
    expect(telegramHandle(' @lp_t2 ')).toBe('lp_t2');
    expect(telegramHandle('@a b')).toBeNull();
    expect(telegramHandle('@@')).toBeNull();
    expect(telegramHandle(null)).toBeNull();
  });
});

describe('hiring access', () => {
  it('only management_supervisor holds hiring.manage by default; root has everything', () => {
    const holders = Object.entries(DEPARTMENTS).filter(([, d]) => (d.permissions as string[]).includes('hiring.manage')).map(([k]) => k);
    expect(holders).toEqual(['management_supervisor']);
    expect(hasPermission({ id: 'r', role: 'ROOT_ADMIN', isRoot: true, permissions: [] }, 'hiring.manage')).toBe(true);
    expect(hasPermission({ id: 'h', role: 'STAFF', isRoot: false, permissions: DEPARTMENTS.hr_manager.permissions }, 'hiring.manage')).toBe(false);
  });
});

import { readFileSync } from 'fs';
describe('hiring is walled off from players', () => {
  const strip = (p: string) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  it('hiring bot module has no points, money or casino code', () => {
    const src = strip('src/lib/hiring-bot.ts');
    expect(src).not.toMatch(/points|casino|wallet|redeem|payout|awardPoints|pointsBalance/i);
  });
});
