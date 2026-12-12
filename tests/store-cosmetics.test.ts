import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { TITLES, titleByCode } from '@/lib/titles';
import { frameByCode } from '@/lib/frames';

const source = (p: string) => readFileSync(p, 'utf8');

/**
 * A store item that changes nothing on screen is decoration, and decoration is
 * the thing the owner does not want sold. Every seeded cosmetic must resolve to
 * something the platform actually renders.
 */
describe('the seeded cosmetics are real', () => {
  const migration = source('prisma/migrations/20270102060000_profile_titles/migration.sql');

  it('adds the column the title is stored in', () => {
    expect(migration).toMatch(/ADD COLUMN "equippedTitle" TEXT/);
  });

  it('seeds the three items at the prices the owner set', () => {
    expect(migration).toMatch(/'royal', 'FRAME'.*500/);
    expect(migration).toMatch(/'avatar-royal', 'AVATAR'.*1000/);
    expect(migration).toMatch(/'veteran', 'TITLE'.*2000/);
    // Re-running the deploy must not duplicate a row.
    expect(migration).toMatch(/ON CONFLICT \("code"\) DO NOTHING/);
  });

  it('the frame item is a frame the profile can draw', () => {
    expect(frameByCode('royal')).not.toBeNull();
  });

  it('the avatar item is an image that exists', () => {
    expect(existsSync('public/avatars/avatar-royal.svg')).toBe(true);
  });

  it('the title item is a title the profile renders', () => {
    const title = titleByCode('veteran');
    expect(title).not.toBeNull();
    expect(title!.nameAr.length).toBeGreaterThan(0);
    // An unknown code renders nothing rather than an empty chip.
    expect(titleByCode('nope')).toBeNull();
    expect(titleByCode(null)).toBeNull();
    for (const t of TITLES) expect(t.chip).toMatch(/border/);
  });

  it('a title can be equipped, and only a real one', () => {
    const store = source('src/lib/store-points.ts');
    expect(store).toMatch(/if \(item\.kind === 'TITLE'\)/);
    expect(store).toMatch(/titleByCode\(item\.code\)/);
    expect(store).toMatch(/equippedTitle: title\.code/);
  });

  it('the profile draws the equipped title next to the name', () => {
    const profile = source('src/app/u/[username]/page.tsx');
    expect(profile).toMatch(/titleByCode\(user\.equippedTitle\)/);
    expect(profile).toMatch(/equippedTitle\.chip/);
  });

  it('the reward balance may buy a title but never a VIP pass', () => {
    // Already covered for the wallet side; repeated here because a title is the
    // item whose price is highest and the one most likely to be wired to VIP.
    const store = source('src/lib/store-points.ts');
    expect(store).toMatch(/REWARD_SPENDABLE_KINDS = \['FRAME', 'BADGE', 'AVATAR', 'TITLE'\]/);
  });
});
