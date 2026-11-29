/**
 * Badge rules for FORTRESS accounts.
 *
 * Three independent badges can appear next to a name:
 *  - verified: the blue check, granted by staff after a request is approved
 *  - owner:    the crown, reserved for the platform owner (isRoot)
 *  - admin:    the shield, for anyone with an elevated staff role
 *
 * They are derived, never stored, so revoking a role instantly removes the
 * badge everywhere without a data migration.
 */

export type BadgeInput = {
  verified?: boolean | null;
  isRoot?: boolean | null;
  role?: string | null;
};

export type BadgeSet = {
  verified: boolean;
  owner: boolean;
  admin: boolean;
};

const STAFF_ROLES = new Set(['ADMIN', 'ROOT_ADMIN', 'MODERATOR', 'STAFF']);

export function badgesFor(user: BadgeInput | null | undefined): BadgeSet {
  if (!user) return { verified: false, owner: false, admin: false };
  const owner = Boolean(user.isRoot);
  const role = (user.role || '').toUpperCase();
  return {
    verified: Boolean(user.verified),
    owner,
    // The owner already wears the crown; the shield is for the rest of the team.
    admin: !owner && STAFF_ROLES.has(role)
  };
}

export function hasAnyBadge(set: BadgeSet): boolean {
  return set.verified || set.owner || set.admin;
}

/** Short Arabic label used in tooltips and aria-labels. */
export function badgeLabel(kind: keyof BadgeSet): string {
  if (kind === 'verified') return 'حساب موثّق';
  if (kind === 'owner') return 'مالك المنصة';
  return 'إدارة المنصة';
}
