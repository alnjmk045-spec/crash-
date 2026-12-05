import { DEPARTMENTS, type Permission } from '@/lib/rbac';

/**
 * FORTRESS STAFF — department registry and access rules.
 *
 * One place that answers three questions for the staff workspace:
 *   which departments exist, which board belongs to each, and who may open it.
 *
 * The department keys are the ones already stored on StaffMember.department, so
 * nothing here invents a second taxonomy. Every rule is pure, which is what the
 * unit tests pin down; the server guard in ./guard.ts applies the same rules
 * before a page renders, so the UI never decides access on its own.
 */

export type StaffDepartment = {
  key: string;
  ar: string;
  en: string;
  /** Two-letter monogram used by the department board tiles. */
  mark: string;
  /** Departments that oversee every board instead of owning one. */
  oversight: boolean;
};

export const STAFF_DEPARTMENTS: StaffDepartment[] = [
  { key: 'administrator', ar: 'مدير النظام', en: 'System administration', mark: 'SA', oversight: true },
  { key: 'hr_manager', ar: 'الموارد البشرية', en: 'Human resources', mark: 'HR', oversight: true },
  { key: 'management_supervisor', ar: 'الإشراف الإداري', en: 'Supervision', mark: 'SV', oversight: true },
  { key: 'technical_support', ar: 'الدعم الفني', en: 'Technical support', mark: 'TS', oversight: false },
  { key: 'customer_support', ar: 'خدمة العملاء', en: 'Customer service', mark: 'CS', oversight: false },
  { key: 'content_review', ar: 'مراجعة المحتوى', en: 'Content moderation', mark: 'CM', oversight: false },
  { key: 'user_management', ar: 'إدارة المستخدمين', en: 'User management', mark: 'UM', oversight: false },
  { key: 'games_management', ar: 'إدارة الألعاب', en: 'Game management', mark: 'GM', oversight: false },
  { key: 'ads_management', ar: 'إدارة الإعلانات', en: 'Advertising management', mark: 'AD', oversight: false },
  { key: 'creator_management', ar: 'إدارة صناع المحتوى', en: 'Creator management', mark: 'CR', oversight: false },
  { key: 'cybersecurity', ar: 'الأمن السيبراني', en: 'Cybersecurity', mark: 'CY', oversight: false },
  { key: 'finance_review', ar: 'المراجعة المالية', en: 'Financial review', mark: 'FR', oversight: false },
  { key: 'operations', ar: 'التشغيل', en: 'Operations', mark: 'OP', oversight: false }
];

const BY_KEY = new Map(STAFF_DEPARTMENTS.map((d) => [d.key, d]));

export function isStaffDepartment(key: string | null | undefined): boolean {
  return Boolean(key && BY_KEY.has(key));
}

export function departmentLabel(key: string | null | undefined, lang: 'ar' | 'en'): string {
  const d = key ? BY_KEY.get(key) : undefined;
  if (d) return lang === 'ar' ? d.ar : d.en;
  return key || (lang === 'ar' ? 'بدون قسم' : 'No department');
}

/**
 * Whether an account may use the staff workspace at all.
 *
 * One rule, used by the page guard and by every API route, so a deactivated
 * staff row cannot keep working through a page while the API still answers.
 * Root is exempt. A missing row is a different state from an inactive one and
 * gets its own message.
 */
export type StaffWorkspaceState = 'ok' | 'no_row' | 'inactive';

export function staffWorkspaceState(row: { active: boolean } | null | undefined, isRoot: boolean): StaffWorkspaceState {
  if (isRoot) return 'ok';
  if (!row) return 'no_row';
  return row.active ? 'ok' : 'inactive';
}

export type StaffActor = {
  isRoot: boolean;
  department: string | null;
  permissions: string[];
};

/** Root, or anyone holding one of the permissions, ignoring department. */
function holds(actor: StaffActor, ...perms: Permission[]): boolean {
  if (actor.isRoot) return true;
  return perms.some((p) => actor.permissions.includes(p));
}

/** May open a department board: their own department, or an oversight role. */
export function canViewDepartmentBoard(actor: StaffActor, department: string): boolean {
  if (!isStaffDepartment(department)) return false;
  if (holds(actor, 'staff.daily.read', 'supervisor.read')) return true;
  return actor.department === department;
}

/** May move people between departments, set titles and permissions. */
export function canManageStaff(actor: StaffActor): boolean {
  return holds(actor, 'staff.manage');
}

/** May set working hours for other people. */
export function canManageShifts(actor: StaffActor): boolean {
  return holds(actor, 'staff.manage', 'staff.shifts');
}

/** May read every report and the attendance roster. */
export function canReadWholeRoster(actor: StaffActor): boolean {
  return holds(actor, 'staff.daily.read', 'supervisor.read');
}

/** May see the HR board (leave, warnings, promotions, reviews). */
export function canReviewPeople(actor: StaffActor): boolean {
  if (holds(actor, 'staff.manage')) return true;
  return actor.department === 'hr_manager' || actor.department === 'administrator';
}

export type StaffNavItem = {
  href: string;
  ar: string;
  en: string;
  icon: string;
  /** Shown only when this returns true; undefined means always. */
  gate?: (actor: StaffActor) => boolean;
};

const ICONS = {
  home: 'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z',
  clock: 'M12 8v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
  calendar: 'M4 6h16v14H4V6Zm4-3v4m8-4v4M4 10h16',
  report: 'M7 3h10v18H7V3Zm3 5h4m-4 4h4m-4 4h4',
  tasks: 'M4 7l2 2 3-3M4 17l2 2 3-3M13 8h7M13 18h7',
  people: 'M17 20v-2a4 4 0 0 0-3-3.9M9 20v-2a4 4 0 0 1 3-3.9M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  chart: 'M4 20V10m5 10V4m5 16v-7m5 7V7',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0'
} as const;

/**
 * The staff workspace navigation, already filtered for this person. The mobile
 * bar and the department boards read from the same list, so a destination can
 * never be visible in one place and forbidden in another.
 */
export function staffNav(actor: StaffActor): StaffNavItem[] {
  const items: StaffNavItem[] = [
    { href: '/staff', ar: 'لوحتي', en: 'My desk', icon: ICONS.home },
    { href: '/staff/attendance', ar: 'الحضور', en: 'Attendance', icon: ICONS.clock },
    { href: '/staff/schedule', ar: 'مواعيد العمل', en: 'Schedule', icon: ICONS.calendar },
    { href: '/staff/reports', ar: 'التقارير اليومية', en: 'Daily reports', icon: ICONS.report },
    { href: '/staff/leave', ar: 'الإجازات', en: 'Leave', icon: ICONS.calendar },
    { href: '/staff/tasks', ar: 'مهامي', en: 'My tasks', icon: ICONS.tasks },
    { href: '/staff/chat', ar: 'الدردشة', en: 'Chat', icon: ICONS.people },
    { href: '/staff/notifications', ar: 'التنبيهات', en: 'Notices', icon: ICONS.bell },
    { href: '/staff/departments', ar: 'أقسام العمل', en: 'Departments', icon: ICONS.people },
    {
      href: '/staff/supervisor',
      ar: 'لوحة الإشراف',
      en: 'Supervisor board',
      icon: ICONS.chart,
      gate: (a) => canReadWholeRoster(a)
    },
    {
      href: '/staff/hr',
      ar: 'الموارد البشرية',
      en: 'HR board',
      icon: ICONS.chart,
      gate: (a) => canReviewPeople(a)
    }
  ];
  return items.filter((i) => (i.gate ? i.gate(actor) : true));
}

/** Department keys the registry knows about, in registry order. */
export function staffDepartmentKeys(): string[] {
  return STAFF_DEPARTMENTS.map((d) => d.key);
}

/**
 * Guard against the two taxonomies drifting: every department a staff row can
 * carry must have a board, and every board must be a real department.
 */
export function departmentsMatchRbac(): { missing: string[]; extra: string[] } {
  const rbacKeys = Object.keys(DEPARTMENTS);
  const registryKeys = staffDepartmentKeys();
  return {
    missing: rbacKeys.filter((k) => !registryKeys.includes(k)),
    extra: registryKeys.filter((k) => !rbacKeys.includes(k))
  };
}
