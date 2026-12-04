import { describe, expect, it } from 'vitest';
import { parseAge, parsePhone, parseName, parseExperience, parseCvUrl, normalizeDigits, splitLines } from '../src/lib/jobs';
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
