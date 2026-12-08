import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

/**
 * Display shows demo accounts so the platform looks alive; money and exports
 * must never include them. These tests keep the two apart as surfaces change.
 */
describe('demo accounts in display vs money', () => {
  it('the creators directory lists demo creators', () => {
    const page = repo('src/app/creators/page.tsx');
    expect(page).not.toContain('REAL_MEMBER_EMAIL');
    // Demo creators stay on display; the owner and staff do not.
    expect(page).toContain('where: { isCreator: true, user: PUBLIC_AUTHOR }');
  });

  it('the home counters show the populated platform', () => {
    const page = repo('src/app/page.tsx');
    expect(page).not.toContain('REAL_MEMBER_EMAIL');
    // The owner wants the site to read as alive: the hero counter reports every
    // account that exists. The real population is an admin number, owner only.
    expect(page).not.toContain('seeded: false');
    expect(page).toContain("prisma.user.count({ where: { status: { not: 'DELETED' } } })");
  });

  it('the public casino leaderboard shows demo accounts too', () => {
    const route = repo('src/app/api/casino/leaderboard/route.ts');
    expect(route).not.toContain('seeded: false');
  });

  it('the leaderboard no longer hides demo accounts', () => {
    const route = repo('src/app/api/leaderboard/route.ts');
    expect(route).not.toContain('isSeedEmail');
  });
});
