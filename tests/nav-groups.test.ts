import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const shell = readFileSync(join(__dirname, '..', 'src', 'components', 'Shell.tsx'), 'utf8');
const adminNav = readFileSync(join(__dirname, '..', 'src', 'components', 'admin', 'nav.ts'), 'utf8');

const block = (name: string) => {
  const start = shell.indexOf(`const ${name}: NavItem[] = [`);
  const end = shell.indexOf('];', start);
  return shell.slice(start, end);
};

describe('navigation groups', () => {
  it('keeps the mobile bar to real destinations only', () => {
    const mobile = block('MOBILE');
    const hrefs = [...mobile.matchAll(/href: '([^']+)'/g)].map((m) => m[1]);
    // Five doors, and every one of them goes somewhere a member uses. /store
    // stays out: it is reachable but empty for a new visitor, and a bar slot is
    // too expensive for a page with nothing on it. Rewards now lives inside
    // Earn, and the Play hub and the Wallet, which had no navigation at all,
    // take the two slots that frees.
    expect(hrefs).toEqual(['/', '/earn', '/play', '/wallet', '/account']);
  });

  it('has an earn hub and no duplicate quick-rail entries', () => {
    const quick = block('QUICK');
    const hrefs = [...quick.matchAll(/href: '([^']+)'/g)].map((m) => m[1]);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).not.toContain('/rewards');
    expect(readFileSync(join(__dirname, '..', 'src', 'app', 'earn', 'page.tsx'), 'utf8')).toContain("href: '/tasks'");
  });

  it('groups the admin sidebar by function and keeps every route reachable', () => {
    const titles = [...adminNav.matchAll(/title: '([^']+)'/g)].map((m) => m[1]);
    // Five buckets, and the money that used to be scattered across two of the old
    // seven now sits in one, with the pages that were reachable only by URL.
    expect(titles).toEqual(['نظرة عامة', 'الأعضاء', 'المال', 'المحتوى', 'النظام']);
    for (const route of ['/admin/store', '/admin/contest', '/admin/polls', '/admin/jobs', '/admin/settings']) {
      expect(adminNav).toContain(route);
    }
  });
});
