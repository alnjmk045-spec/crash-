/**
 * Accounts that exist only because a seed script created them.
 *
 * Every seed in this repo registers people on a `fortress.local` address
 * (`layla@fortress.local`, `fan_000123@followers.fortress.local`, the staff
 * fixtures), and that domain cannot receive mail. They exist to fill a
 * development database, never to be shown to members as real people.
 *
 * Display and money are different questions. Public surfaces show demo accounts
 * on purpose: the owner wants a platform that looks alive, and a demo creator on
 * a directory page harms nobody. Money and reporting are the opposite: a demo
 * account must never hold withdrawable value, appear in a payout, or land in a
 * financial total or an export that leaves the building. Use this helper for the
 * second case only.
 */

/** Any address under this domain belongs to a seed script, never a member. */
export const SEED_EMAIL_DOMAIN = 'fortress.local';

export function isSeedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(SEED_EMAIL_DOMAIN);
}

/** Prisma filter for `User.email`: keeps real members, drops seed accounts. */
export const REAL_MEMBER_EMAIL = { not: { endsWith: SEED_EMAIL_DOMAIN } } as const;
