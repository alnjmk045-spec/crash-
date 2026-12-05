import { describe, expect, it } from 'vitest';
import { t, dir } from '../src/lib/i18n';
import { isSportsPath } from '../src/lib/feature-flags';

describe('internationalisation helpers', () => {
  it('returns the selected language dictionary value', () => {
    expect(t('ar', 'welcome')).toBe('أهلًا بك في فورتريس');
    expect(t('en', 'welcome')).toBe('Welcome to FORTRESS');
  });

  it('keeps Arabic right-to-left and English left-to-right', () => {
    expect(dir('ar')).toBe('rtl');
    expect(dir('en')).toBe('ltr');
  });

  it('provides the same stable brand label in both languages', () => {
    expect(t('ar', 'brand')).toBe('FORTRESS');
    expect(t('en', 'brand')).toBe('FORTRESS');
  });
});

describe('sports route path gate', () => {
  it('matches the sports root and nested paths', () => {
    expect(isSportsPath('/sports')).toBe(true);
    expect(isSportsPath('/sports/fixtures')).toBe(true);
    expect(isSportsPath('/sports/live/today')).toBe(true);
  });

  it('does not match similarly prefixed unrelated paths', () => {
    expect(isSportsPath('/')).toBe(false);
    expect(isSportsPath('/sport')).toBe(false);
    expect(isSportsPath('/sportsbook')).toBe(false);
    expect(isSportsPath('/games/sports')).toBe(false);
  });
});
