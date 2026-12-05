import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { DEPARTMENTS } from '../src/lib/rbac';
import {
  STAFF_DEPARTMENTS,
  canManageShifts,
  canManageStaff,
  canReadWholeRoster,
  canReviewPeople,
  canViewDepartmentBoard,
  departmentLabel,
  departmentsMatchRbac,
  isStaffDepartment,
  staffDepartmentKeys,
  staffNav,
  type StaffActor
} from '../src/lib/staff/registry';

const actor = (over: Partial<StaffActor> = {}): StaffActor => ({
  isRoot: false,
  department: 'technical_support',
  permissions: [],
  ...over
});

describe('staff department registry', () => {
  it('has a board for every department the RBAC layer knows, and no extras', () => {
    expect(departmentsMatchRbac()).toEqual({ missing: [], extra: [] });
    expect(staffDepartmentKeys().sort()).toEqual(Object.keys(DEPARTMENTS).sort());
  });

  it('labels every department in both languages', () => {
    for (const d of STAFF_DEPARTMENTS) {
      expect(d.ar.length).toBeGreaterThan(0);
      expect(d.en.length).toBeGreaterThan(0);
      expect(departmentLabel(d.key, 'ar')).toBe(d.ar);
      expect(departmentLabel(d.key, 'en')).toBe(d.en);
    }
  });

  it('treats unknown keys as not-departments and still prints something', () => {
    expect(isStaffDepartment('not_a_department')).toBe(false);
    expect(isStaffDepartment(null)).toBe(false);
    expect(departmentLabel('not_a_department', 'ar')).toBe('not_a_department');
    expect(departmentLabel(null, 'ar')).toBe('بدون قسم');
  });
});

describe('department board access', () => {
  it('lets a member open their own board only', () => {
    const a = actor({ department: 'customer_support' });
    expect(canViewDepartmentBoard(a, 'customer_support')).toBe(true);
    expect(canViewDepartmentBoard(a, 'finance_review')).toBe(false);
    expect(canViewDepartmentBoard(a, 'games_management')).toBe(false);
  });

  it('lets oversight permissions open any real board', () => {
    const supervisor = actor({ department: 'management_supervisor', permissions: ['supervisor.read'] });
    expect(canViewDepartmentBoard(supervisor, 'cybersecurity')).toBe(true);
    const daily = actor({ department: 'hr_manager', permissions: ['staff.daily.read'] });
    expect(canViewDepartmentBoard(daily, 'operations')).toBe(true);
  });

  it('lets root open everything and refuses keys that are not departments', () => {
    const root = actor({ isRoot: true, department: null });
    expect(canViewDepartmentBoard(root, 'ads_management')).toBe(true);
    expect(canViewDepartmentBoard(root, '../admin')).toBe(false);
  });

  it('does not treat a department named in a permission as membership', () => {
    const stranger = actor({ department: null, permissions: [] });
    for (const key of staffDepartmentKeys()) {
      expect(canViewDepartmentBoard(stranger, key)).toBe(false);
    }
  });
});

describe('staff management permissions', () => {
  it('requires staff.manage to move people or set hours', () => {
    expect(canManageStaff(actor())).toBe(false);
    expect(canManageStaff(actor({ permissions: ['staff.manage'] }))).toBe(true);
    expect(canManageStaff(actor({ isRoot: true }))).toBe(true);
    expect(canManageShifts(actor({ permissions: ['staff.shifts'] }))).toBe(true);
    expect(canManageShifts(actor({ permissions: ['staff.manage'] }))).toBe(true);
    expect(canManageShifts(actor())).toBe(false);
  });

  it('scopes the whole roster to oversight roles', () => {
    expect(canReadWholeRoster(actor())).toBe(false);
    expect(canReadWholeRoster(actor({ permissions: ['supervisor.read'] }))).toBe(true);
    expect(canReadWholeRoster(actor({ permissions: ['staff.daily.read'] }))).toBe(true);
    expect(canReadWholeRoster(actor({ isRoot: true }))).toBe(true);
  });

  it('scopes the HR board to HR, administration and staff.manage', () => {
    expect(canReviewPeople(actor())).toBe(false);
    expect(canReviewPeople(actor({ department: 'hr_manager' }))).toBe(true);
    expect(canReviewPeople(actor({ department: 'administrator' }))).toBe(true);
    expect(canReviewPeople(actor({ permissions: ['staff.manage'] }))).toBe(true);
    expect(canReviewPeople(actor({ department: 'technical_support', permissions: ['supervisor.read'] }))).toBe(false);
  });
});

describe('staff navigation', () => {
  it('gives a plain member the personal surfaces and no oversight board', () => {
    const hrefs = staffNav(actor()).map((i) => i.href);
    expect(hrefs).toContain('/staff');
    expect(hrefs).toContain('/staff/attendance');
    expect(hrefs).toContain('/staff/reports');
    expect(hrefs).not.toContain('/staff/supervisor');
    expect(hrefs).not.toContain('/staff/hr');
  });

  it('adds the supervisor board only for oversight, the HR board only for reviewers', () => {
    expect(staffNav(actor({ permissions: ['supervisor.read'] })).map((i) => i.href)).toContain('/staff/supervisor');
    expect(staffNav(actor({ department: 'hr_manager' })).map((i) => i.href)).toContain('/staff/hr');
    expect(staffNav(actor({ isRoot: true })).map((i) => i.href)).toEqual(
      expect.arrayContaining(['/staff/supervisor', '/staff/hr'])
    );
  });

  it('keeps every destination inside the staff workspace and unique', () => {
    for (const a of [actor(), actor({ isRoot: true }), actor({ department: 'hr_manager', permissions: ['supervisor.read'] })]) {
      const hrefs = staffNav(a).map((i) => i.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
      for (const href of hrefs) expect(href.startsWith('/staff')).toBe(true);
    }
  });
});

describe('server-side enforcement', () => {
  const pages = (dir: string): string[] =>
    readdirSync(dir).flatMap((entry) => {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) return pages(full);
      return entry === 'page.tsx' ? [full] : [];
    });

  it('gates every staff page on the server', () => {
    const root = join(__dirname, '..', 'src', 'app', 'staff');
    const files = pages(root);
    expect(files.length).toBeGreaterThan(4);
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      const isPublicStatePage = file.endsWith(join('staff', 'unavailable', 'page.tsx'));
      if (isPublicStatePage) {
        // The "not a staff account" page must not require staff context or it
        // would redirect to itself.
        expect(src).not.toContain('requireStaffContext');
        continue;
      }
      if (/^\s*['"]use client['"]/m.test(src)) {
        // An interactive page may be a client component, but then it must not
        // reach the database itself: every privileged read and write goes
        // through /api/staff/*, which re-checks staff status per request.
        expect(src, `${file} must not import prisma`).not.toContain("from '@/lib/db'");
        const paths = [...src.matchAll(/'\/api\/[^'`]+/g)].map((m) => m[0].slice(1));
        expect(paths.length, `${file} should call the staff API`).toBeGreaterThan(0);
        for (const path of paths) expect(path.startsWith('/api/staff')).toBe(true);
        continue;
      }
      expect(src, `${file} must call the server guard`).toContain('requireStaffContext');
    }
  });

  it('applies the board rule inside the board page, not only in the index', () => {
    const board = readFileSync(join(__dirname, '..', 'src', 'app', 'staff', 'departments', '[key]', 'page.tsx'), 'utf8');
    expect(board).toContain('canViewDepartmentBoard');
    const supervisor = readFileSync(join(__dirname, '..', 'src', 'app', 'staff', 'supervisor', 'page.tsx'), 'utf8');
    expect(supervisor).toContain('canReadWholeRoster');
    const hr = readFileSync(join(__dirname, '..', 'src', 'app', 'staff', 'hr', 'page.tsx'), 'utf8');
    expect(hr).toContain('canReviewPeople');
  });
});
