import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { DEPARTMENTS } from '@/lib/rbac';

const read = (p: string) => readFileSync(p, 'utf8');

const SWAPS: { file: string; perm: string; what: string }[] = [
  { file: 'src/app/api/admin/autopilot/content/route.ts', perm: 'videos.moderate', what: 'AI draft queue' },
  { file: 'src/app/api/admin/autopilot/publish/route.ts', perm: 'videos.moderate', what: 'publish to feed' },
  { file: 'src/app/api/admin/cms/route.ts', perm: 'videos.moderate', what: 'CMS pages' },
  { file: 'src/app/api/admin/design/route.ts', perm: 'videos.moderate', what: 'design studio' },
  { file: 'src/app/api/admin/translations/route.ts', perm: 'help.manage', what: 'dictionary overrides' },
  { file: 'src/app/api/admin/polls/route.ts', perm: 'community.moderate', what: 'community polls' },
];

describe('content and publishing desks', () => {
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
