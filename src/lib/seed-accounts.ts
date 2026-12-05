import type { Prisma } from '@prisma/client';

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
 * financial total or an export that leaves the building. Use the money filters
 * for the second case only.
 */

/** Any address under this domain belongs to a seed script, never a member. */
export const SEED_EMAIL_DOMAIN = 'fortress.local';

export function isSeedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(SEED_EMAIL_DOMAIN);
}

export function isSeedAccount(user: { email?: string | null } | null | undefined): boolean {
  return isSeedEmail(user?.email);
}

/** Prisma filter for `User.email`: keeps real members, drops seed accounts. */
export const REAL_MEMBER_EMAIL = { not: { endsWith: SEED_EMAIL_DOMAIN } } as const;

/**
 * Prisma filter fragment for "a real account". Spread it into a `where`:
 * `prisma.user.findMany({ where: { ...NOT_SEED_ACCOUNT } })`.
 */
export const NOT_SEED_ACCOUNT = {
  email: { not: { endsWith: `@${SEED_EMAIL_DOMAIN}` } }
} as const;

/**
 * Every account a seed script or a test created, for the owner's real figures.
 * Wider than the money filter above: it also covers subdomains of the seed
 * domain (the follower fixtures live on `followers.fortress.local`) and the
 * reserved example and test domains that test runs leave behind.
 */
export const NOT_DEMO_ACCOUNT: Prisma.UserWhereInput = {
  NOT: {
    OR: [
      { email: { endsWith: SEED_EMAIL_DOMAIN } },
      { email: { endsWith: '.test' } },
      { email: { endsWith: '.example' } },
      { email: { endsWith: '@example.com' } },
      { email: { endsWith: '@example.org' } },
      { email: { endsWith: '@example.net' } }
    ]
  }
};
