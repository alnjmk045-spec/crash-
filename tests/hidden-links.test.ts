import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { HIDDEN_ROUTES, isHiddenPath } from '../src/lib/feature-flags';

/**
 * A hidden route answers 404 in the middleware, so any visible link to it is a
 * dead link: the member taps it and lands on a 404 page, which reads as a broken
 * platform. The home quick actions, the shell rail and /earn all filter through
 * isHiddenPath, and these tests hold that.
 */
describe('hidden routes are never linked', () => {
  it('knows which routes are hidden', () => {
    expect(HIDDEN_ROUTES.length).toBeGreaterThan(0);
    expect(isHiddenPath('/offers-wall')).toBe(true);
    expect(isHiddenPath('/offers-wall/anything')).toBe(true);
    expect(isHiddenPath('/wallet')).toBe(false);
    expect(isHiddenPath('/offers')).toBe(false);
  });

  it('the surfaces that list links filter them', () => {
    for (const file of ['src/components/Shell.tsx', 'src/app/page.tsx', 'src/app/earn/page.tsx']) {
      expect(readFileSync(file, 'utf8'), file).toContain('isHiddenPath');
    }
  });

  it('the quick-action rail is filtered, not just the palette', () => {
    const shell = readFileSync('src/components/Shell.tsx', 'utf8');
    expect(shell).toContain('QUICK.filter');
  });

  it('both home link lists are filtered, the actions and the grouped grid', () => {
    const home = readFileSync('src/app/page.tsx', 'utf8');
    expect(home).toContain('actions.filter((a) => !isHiddenPath(a.href))');
    expect(home).toContain('g.items.filter((it) => !isHiddenPath(it.href))');
  });
});
