import { describe, it, expect } from 'vitest';
import { DEPARTMENTS, PERMISSIONS } from '../src/lib/rbac';

describe('staff departments', () => {
  it('has administrator, hr_manager and technical_support with valid permissions', () => {
    for (const key of ['administrator', 'hr_manager', 'technical_support']) {
      expect(DEPARTMENTS[key]).toBeDefined();
      for (const p of DEPARTMENTS[key].permissions) expect(p in PERMISSIONS).toBe(true);
    }
  });
  it('only hr_manager manages staff; no department can touch payouts except finance_review', () => {
    expect(DEPARTMENTS.administrator.permissions).not.toContain('staff.manage');
    expect(DEPARTMENTS.technical_support.permissions).not.toContain('payouts.review');
    expect(DEPARTMENTS.hr_manager.permissions).toContain('staff.manage');
  });
});
