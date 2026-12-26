import { prisma } from '@/lib/db';

/**
 * The one balance.
 *
 * The member surface reads this and nothing else. The other stores in the
 * schema (the wallet kinds, the casino chip ledger) keep their history but are
 * not read here, so no screen can disagree with another about what a member has.
 */
export async function memberBalance(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } });
  return Math.max(0, user?.pointsBalance ?? 0);
}

export const BALANCE_NAME = { ar: 'نقاطك', en: 'Your points' } as const;

/** One glyph for one thing, everywhere. */
export const BALANCE_GLYPH = '★';
