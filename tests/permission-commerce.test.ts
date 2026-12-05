import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { DEPARTMENTS } from '@/lib/rbac';

const read = (p: string) => readFileSync(p, 'utf8');

const SWAPS: { file: string; perm: string; what: string }[] = [
  { file: 'src/app/api/admin/contest/route.ts', perm: 'games.manage', what: 'contests' },
  { file: 'src/app/api/admin/coupons/route.ts', perm: 'ads.manage', what: 'coupons' },
  { file: 'src/app/api/admin/offerwall/route.ts', perm: 'ads.manage', what: 'offerwall config' },
  { file: 'src/app/api/admin/store/route.ts', perm: 'earnings.review', what: 'store order states' },
  { file: 'src/app/api/admin/[...path]/route.ts', perm: 'users.write', what: 'VIP tiers' },
];

describe('commerce and member desks', () => {
  for (const { file, perm, what } of SWAPS) {
    it(`${what} needs ${perm} and not settings.write`, () => {
      const src = read(file);
      expect(src).toContain("'" + perm + "'");
      expect(src).not.toContain("'settings.write'");
    });
  }

  it('gates only on permissions a department holds', () => {
    const held = new Set<string>();
    for (const dept of Object.values(DEPARTMENTS)) {
      for (const p of dept.permissions) held.add(p);
    }
    for (const { perm } of SWAPS) expect(held.has(perm)).toBe(true);
  });
});
