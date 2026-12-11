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

/**
 * One route file can serve several desks, and a single file-wide check for
 * 'settings.write' would fail the moment any other case in it needs that
 * permission. So for the shared admin route the check is scoped to the case
 * under test, and every other file is still checked whole.
 */
function caseBlock(file: string, marker: string): string {
  const src = read(file);
  // The write handler, not the read one: 'vip' exists in both, and only the
  // write case is the one that can change the tiers.
  const post = src.indexOf('export async function POST');
  const start = src.indexOf(marker, post === -1 ? 0 : post);
  if (start === -1) return '';
  const next = src.indexOf("\n      case '", start + marker.length);
  return src.slice(start, next === -1 ? undefined : next);
}

describe('commerce and member desks', () => {
  for (const { file, perm, what } of SWAPS) {
    it(`${what} needs ${perm} and not settings.write`, () => {
      // The shared admin route is checked per case; everything else whole.
      const src = file.includes('[...path]') ? caseBlock(file, "case 'vip': {") : read(file);
      expect(src.length, `${what} block found`).toBeGreaterThan(0);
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
