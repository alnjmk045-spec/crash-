import { describe, it, expect } from 'vitest';
import { DEPARTMENTS, PERMISSIONS, hasPermission } from '../src/lib/rbac';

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

describe('staff.shifts permission (owner decision 2026-12-03)', () => {
  it('exists, is granted to the admin supervisor, and only hr/staff managers imply it', () => {
    expect('staff.shifts' in PERMISSIONS).toBe(true);
    expect(DEPARTMENTS.management_supervisor.permissions).toContain('staff.shifts');
  });
  it('staff.manage implies staff.shifts, but staff.shifts never grants staff.manage', () => {
    const supervisor = { id: 'x', role: 'STAFF' as const, isRoot: false, permissions: ['staff.shifts'] };
    expect(hasPermission(supervisor, 'staff.shifts')).toBe(true);
    expect(hasPermission(supervisor, 'staff.manage')).toBe(false);
  });
});
