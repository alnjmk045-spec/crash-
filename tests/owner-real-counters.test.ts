import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isSeedEmail } from '../src/lib/seed-accounts';

const src = (p: string) => readFileSync(p, 'utf8');

describe('owner-only real counters', () => {
  it('gates the real figures on the server, by role, never by email', () => {
    const page = src('src/app/page.tsx');
    expect(page).toContain("me?.isRoot");
    expect(page).toContain("me?.role === 'ROOT_ADMIN'");
    expect(page).toContain('isOwner ? realUsers : usersCount');
    // The hero band no longer advertises the thin library counts; the honest
    // figures behind them still exist and stay owner-only.
    expect(page).toContain('realVideos');
    expect(page).toContain('realCreators');
    // the gate must not be an email comparison
    expect(page).not.toMatch(/ROOT_ADMIN_EMAIL/);
    expect(page).not.toMatch(/alnjmk045@/);
  });

  it('labels the real figures so the owner can tell them apart', () => {
    const page = src('src/app/page.tsx');
    expect(page).toContain('ownerNote');
    expect(page).toContain('تظهر لك وحدك');
  });

  it('counts a demo account as demo on the seed domain and its subdomains', () => {
    expect(isSeedEmail('fan_000281@followers.fortress.local')).toBe(true);
    expect(isSeedEmail('layla@fortress.local')).toBe(true);
    expect(isSeedEmail('kareem@gmail.com')).toBe(false);
  });
});
