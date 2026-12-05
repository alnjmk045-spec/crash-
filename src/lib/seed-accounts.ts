/**
 * Demo accounts created by `prisma/seed.ts` all use the reserved
 * `@fortress.local` domain. They are fixtures, not people, and the product rule
 * is that a live site never shows sample people as real members, creators or
 * activity. Every list that shows people filters them out with
 * `NOT_SEED_ACCOUNT`; every direct lookup answers as if the account is absent.
 */
export const SEED_EMAIL_DOMAIN = 'fortress.local';

export function isSeedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${SEED_EMAIL_DOMAIN}`);
}

export function isSeedAccount(user: { email?: string | null } | null | undefined): boolean {
  return isSeedEmail(user?.email);
}

/**
 * Prisma filter fragment for "a real account". Spread it into a `where`:
 * `prisma.user.findMany({ where: { ...NOT_SEED_ACCOUNT } })`.
 */
export const NOT_SEED_ACCOUNT = {
  email: { not: { endsWith: `@${SEED_EMAIL_DOMAIN}` } }
} as const;
