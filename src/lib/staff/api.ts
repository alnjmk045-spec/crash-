import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ApiError } from '@/lib/http';
import { permissionsFor } from '@/lib/rbac';
import {
  canManageStaff,
  canReadWholeRoster,
  canReviewPeople,
  staffWorkspaceState,
  type StaffActor
} from './registry';

/**
 * Shared context for the staff API routes.
 *
 * requireStaff already enforces the session, the staff role, the 2FA
 * requirement and the working-hours gate. On top of that this resolves the
 * person's department and permissions into the same StaffActor the pages use,
 * so a route and the page it serves cannot disagree about who may do what.
 */
export type StaffApiContext = {
  userId: string;
  username: string;
  actor: StaffActor;
  department: string | null;
  title: string | null;
  staffId: string | null;
  isRoot: boolean;
  /** May move people, set hours, issue warnings, decide leave, write reviews. */
  reviewer: boolean;
  /** May read every department's data. */
  overseer: boolean;
  /** May change a StaffMember row (titles, departments, promotions). */
  manager: boolean;
};

export async function staffApiContext(): Promise<StaffApiContext> {
  const user = await requireStaff();
  const [staff, permissions] = await Promise.all([
    prisma.staffMember.findUnique({ where: { userId: user.id }, select: { id: true, department: true, title: true, active: true } }),
    permissionsFor(user)
  ]);
  const isRoot = Boolean(user.isRoot || user.role === 'ROOT_ADMIN');

  // The same state the page guard uses. Enforced here so all sixteen handlers
  // inherit it, instead of each one remembering to check the flag.
  const state = staffWorkspaceState(staff, isRoot);
  if (state === 'no_row') throw new ApiError(403, 'هذه الميزة لحسابات الموظفين فقط', 'NOT_STAFF');
  if (state === 'inactive') throw new ApiError(403, 'حسابك موقوف حاليًا. كلّم الإدارة.', 'STAFF_INACTIVE');

  const actor: StaffActor = { isRoot, department: staff?.department ?? null, permissions };

  return {
    userId: user.id,
    username: user.username,
    actor,
    department: staff?.department ?? null,
    title: staff?.title ?? null,
    staffId: staff?.id ?? null,
    isRoot,
    reviewer: canReviewPeople(actor),
    overseer: canReadWholeRoster(actor),
    manager: canManageStaff(actor)
  };
}

/** Everyone who should hear about a people-process event (HR + administration). */
export async function hrUserIds(): Promise<string[]> {
  const rows = await prisma.staffMember.findMany({
    where: { active: true, department: { in: ['hr_manager', 'administrator'] } },
    select: { userId: true }
  });
  return rows.map((r) => r.userId);
}
