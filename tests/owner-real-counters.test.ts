import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isSeedEmail } from '../src/lib/seed-accounts';

const src = (p: string) => readFileSync(p, 'utf8');

describe("the populated figures are public, the real count is the owner's", () => {
  it('prints the populated population for every visitor', () => {
    const page = src('src/app/page.tsx');
    // The owner asked for a platform that reads as alive, so the landing page
    // reports every account that exists, demo rows included, to everyone.
    expect(page).toContain("prisma.user.count({ where: { status: { not: 'DELETED' } } })");
    expect(page).not.toContain('seeded: false');
    // The label still says what the number measures: registered members.
    expect(page).toContain("sUsers: 'عضو مسجّل'");
    // the rule must not be an email comparison at the counter
    expect(page).not.toMatch(/ROOT_ADMIN_EMAIL/);
    expect(page).not.toMatch(/alnjmk045@/);
  });

  it('never puts the real figure on the landing page', () => {
    const page = src('src/app/page.tsx');
    expect(page).not.toContain('isOwner ? realUsers : usersCount');
    expect(page).not.toContain('realUsers');
    expect(page).not.toContain('realVideos');
    expect(page).not.toContain('realCreators');
  });

  it('keeps the real count in the admin area, counted for the owner only', () => {
    const route = src('src/app/api/admin/[...path]/route.ts');
    expect(route).toContain('isRootActor(actor)');
    expect(route).toContain("seeded: false, status: { not: 'DELETED' }");
    expect(route).toContain('...(root ? { realUsers: realUsers ?? 0 } : {})');
    const admin = src('src/app/admin/page.tsx');
    expect(admin).toContain('أعضاء حقيقيون');
    expect(admin).toContain('realUsers?: number');
  });

  it('counts a demo account as demo on the seed domain and its subdomains', () => {
    expect(isSeedEmail('fan_000281@followers.fortress.local')).toBe(true);
    expect(isSeedEmail('layla@fortress.local')).toBe(true);
    expect(isSeedEmail('kareem@gmail.com')).toBe(false);
  });
});
