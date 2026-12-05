import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { DEPARTMENTS } from '@/lib/rbac';

const read = (p: string) => readFileSync(p, 'utf8');

describe('staff can reach the work their desk owns', () => {
  it('lets finance settle offerwall redemptions without settings.write', () => {
    const route = read('src/app/api/admin/offerwall/redemptions/route.ts');
    expect(route).toMatch(/requirePermission\(user, 'earnings\.review'\)/);
    expect(route).not.toMatch(/'settings\.write'/);
    expect(DEPARTMENTS.finance_review.permissions).toContain('earnings.review');
  });

  it('lets oversight schedule, edit, delete and run reports', () => {
    for (const file of [
      'src/app/api/admin/scheduled-reports/route.ts',
      'src/app/api/admin/scheduled-reports/[id]/run/route.ts',
      'src/app/api/admin/scheduled-reports/[id]/csv/route.ts'
    ]) {
      const route = read(file);
      expect(route).toMatch(/requirePermission\(actor, 'audit\.read'\)/);
      expect(route).not.toMatch(/'settings\.write'/);
    }
    expect(DEPARTMENTS.finance_review.permissions).toContain('audit.read');
    expect(DEPARTMENTS.management_supervisor.permissions).toContain('audit.read');
    expect(DEPARTMENTS.cybersecurity.permissions).toContain('audit.read');
  });

  it('keeps settings.write itself owner-only until it is handed out deliberately', () => {
    for (const dept of Object.values(DEPARTMENTS)) {
      expect(dept.permissions).not.toContain('settings.write');
    }
  });
});
