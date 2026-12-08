import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isSeedEmail } from '../src/lib/seed-accounts';

const src = (p: string) => readFileSync(p, 'utf8');

describe('honest counters, for everybody', () => {
  it('counts people, not seeded filler, for every visitor', () => {
    const page = src('src/app/page.tsx');
    // One set of figures. A seeded account is not a member, so the hero count
    // excludes it and nobody — owner included — gets an inflated number.
    expect(page).toContain("prisma.user.count({ where: { seeded: false, status: { not: 'DELETED' } } })");
    expect(page).toContain('seeded: false');
    // The label says what the number measures: registered members, not activity.
    expect(page).toContain("sUsers: 'عضو مسجّل'");
    // the rule must not be an email comparison at the counter
    expect(page).not.toMatch(/ROOT_ADMIN_EMAIL/);
    expect(page).not.toMatch(/alnjmk045@/);
  });

  it('never sends the owner a number the public cannot see', () => {
    const page = src('src/app/page.tsx');
    expect(page).not.toContain('isOwner ? realUsers : usersCount');
    expect(page).not.toContain('realVideos');
    expect(page).not.toContain('realCreators');
  });

  it('counts a demo account as demo on the seed domain and its subdomains', () => {
    expect(isSeedEmail('fan_000281@followers.fortress.local')).toBe(true);
    expect(isSeedEmail('layla@fortress.local')).toBe(true);
    expect(isSeedEmail('kareem@gmail.com')).toBe(false);
  });
});
