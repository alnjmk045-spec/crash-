import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { HIDDEN_ROUTES, EMPTY_ROUTES_HIDDEN, isHiddenPath } from '@/lib/feature-flags';

const root = join(__dirname, '..', 'src');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : [];
  });
}

describe('a route with nothing behind it is not advertised', () => {
  it('matches the route and everything under it', () => {
    expect(isHiddenPath('/community')).toBe(true);
    expect(isHiddenPath('/community/groups')).toBe(true);
    expect(isHiddenPath('/community/')).toBe(true);
    // near misses stay visible
    expect(isHiddenPath('/messages')).toBe(false);
    expect(isHiddenPath('/studio')).toBe(false);
    expect(isHiddenPath('/offers')).toBe(false);
  });

  it('keeps the two features that are only quiet, and the one he will use', () => {
    for (const keep of ['/messages', '/studio', '/offers']) {
      expect(HIDDEN_ROUTES).not.toContain(keep);
    }
  });

  it('has no visible page linking to a hidden route', () => {
    if (!EMPTY_ROUTES_HIDDEN) return; // flag off: the routes are live again
    const offenders: string[] = [];
    for (const file of walk(root)) {
      // A hidden page may link to another hidden page; what matters is that a
      // page a member can reach does not send them to a 404.
      const own = file.slice(root.length).replace(/\\/g, '/');
      // src/app/community/page.tsx -> /community
      const route = '/' + own.replace(/^\/?app\/?/, '').replace(/\/page\.tsx$/, '');
      const reachable = !isHiddenPath(route) && !route.startsWith('/admin');
      if (!reachable) continue;
      const src = readFileSync(file, 'utf8');
      // A link that only renders while the flag is off is not a link to a 404.
      if (src.includes('EMPTY_ROUTES_HIDDEN')) continue;
      for (const hidden of HIDDEN_ROUTES) {
        if (new RegExp(`href=["'\`]${hidden}["'\`]`).test(src)) offenders.push(`${route} -> ${hidden}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
