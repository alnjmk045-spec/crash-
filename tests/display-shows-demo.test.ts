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

  it('the home counters count people, not seeded filler', () => {
    const page = repo('src/app/page.tsx');
    expect(page).not.toContain('REAL_MEMBER_EMAIL');
    // The policy changed: a generated account is not a member, so the hero
    // counter reports the real population instead of the seeded one.
    expect(page).toContain("prisma.user.count({ where: { seeded: false, status: { not: 'DELETED' } } })");
    expect(page).toContain('seeded: false');
  });

  it('the leaderboard no longer hides demo accounts', () => {
    const route = repo('src/app/api/leaderboard/route.ts');
    expect(route).not.toContain('isSeedEmail');
  });
});
