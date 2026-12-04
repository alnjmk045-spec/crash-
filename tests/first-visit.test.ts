import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { POINTS_RULES } from '../src/lib/points-rules';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('first visit', () => {
  it('explains the first five minutes to guests, with the real welcome bonus', () => {
    const home = src('app/page.tsx');
    expect(home).toContain('stepsTitle');
    expect(home).toContain('step1B');
    expect(home).toMatch(/!me && \(/);
    // The bonus quoted on the page is the one the server awards.
    expect(POINTS_RULES.SIGNUP_BONUS).toBe(50);
    expect(src('app/register/page.tsx')).toContain('POINTS_RULES.SIGNUP_BONUS');
  });

  it('gives new members a start-here card that can be dismissed', () => {
    const home = src('app/page.tsx');
    const card = src('components/StartHere.tsx');
    expect(home).toContain('{isNew && <StartHere />}');
    expect(home).toMatch(/createdAt[\s\S]{0,80}7 \* 24 \* 3600 \* 1000/);
    expect(card).toContain('fortress_start_here');
    for (const href of ['/rewards', '/games', '/shorts', '/download']) {
      expect(card).toContain(href);
    }
  });

  it('never prints the visitor IP back on the signup form', () => {
    const reg = src('app/register/page.tsx');
    expect(reg).not.toContain('عنوان IP');
    expect(reg).not.toMatch(/\{geo\.ip\}/);
  });

  it('keeps the launch splash under a second of brand animation', () => {
    const splash = src('components/Splash.tsx');
    expect(splash).not.toContain('4200');
    expect(splash).toMatch(/slow-2g[\s\S]{0,120}900/);
  });
});
