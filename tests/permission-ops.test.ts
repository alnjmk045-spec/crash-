import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { DEPARTMENTS } from '@/lib/rbac';

const read = (p: string) => readFileSync(p, 'utf8');

const SWAPS: { file: string; perm: string; what: string }[] = [
  { file: 'src/app/api/admin/app-update/route.ts', perm: 'notifications.send', what: 'app update gate' },
  { file: 'src/app/api/admin/email-test/route.ts', perm: 'support.reply', what: 'mail probe' },
  { file: 'src/app/api/oracle/knowledge/route.ts', perm: 'help.manage', what: 'ORACLE knowledge write' },
  { file: 'src/app/api/oracle/knowledge/[id]/route.ts', perm: 'help.manage', what: 'ORACLE knowledge edit' },
];

describe('operations and support desks', () => {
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
