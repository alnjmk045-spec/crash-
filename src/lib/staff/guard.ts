import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { permissionsFor } from '@/lib/rbac';
import { staffWorkspaceState, type StaffActor } from './registry';

/**
 * FORTRESS STAFF — the server-side gate for /staff.
 *
 * Every staff page calls this before it renders or reads anything. The rules
 * come from the same registry the navigation uses, so a link that is hidden and
 * a page that is refused cannot disagree. Nothing in the staff workspace trusts
 * a client-supplied department or permission.
 */

export type StaffContext = {
  user: { id: string; username: string; role: string; isRoot: boolean };
  staff: { id: string; department: string; title: string; active: boolean } | null;
  actor: StaffActor;
  displayName: string;
  avatarUrl: string | null;
};

function isStaffRole(role: string, isRoot: boolean): boolean {
  return isRoot || role === 'STAFF' || role === 'ROOT_ADMIN';
}

/**
 * Resolve the signed-in staff member. Redirects out of the workspace rather
 * than rendering a page the person cannot act on:
 *   - no session      -> /login
 *   - not staff       -> /
 *   - staff row gone  -> /staff/unavailable (their account is deactivated)
 */
export async function requireStaffContext(): Promise<StaffContext> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/staff');

  const isRoot = Boolean(user.isRoot || user.role === 'ROOT_ADMIN');
  if (!isStaffRole(user.role, isRoot)) redirect('/');

  const [staff, permissions] = await Promise.all([
    prisma.staffMember.findUnique({ where: { userId: user.id } }).catch(() => null),
    permissionsFor(user).catch(() => [] as string[])
  ]);

  // A deactivated staff row loses the workspace on its next request, and the
  // page it lands on explains which state it is in instead of bouncing to login.
  const state = staffWorkspaceState(staff, isRoot);
  if (state === 'no_row') redirect('/staff/unavailable?reason=no_row');
  if (state === 'inactive') redirect('/staff/unavailable?reason=inactive');

  return {
    user: { id: user.id, username: user.username, role: user.role, isRoot },
    staff: staff
      ? { id: staff.id, department: staff.department, title: staff.title, active: staff.active }
      : null,
    actor: {
      isRoot,
      department: staff?.department ?? null,
      permissions
    },
    displayName: user.username,
    avatarUrl: null
  };
}
