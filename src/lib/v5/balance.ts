import { prisma } from '@/lib/db';
import { getChipBalance } from '@/lib/chips';
import type { Balances } from './balance-labels';

/**
 * The two balances, and nothing else.
 *
 * A member has exactly two numbers: the points they earn (read here) and the
 * play points a game stakes (read from the chips module, which owns them). Every
 * screen that shows a number reads one of these two, so no screen can invent a
 * third, and nothing here writes or converts either balance.
 */
export type { Balances } from './balance-labels';
export { POINTS, PLAY } from './balance-labels';

export async function memberBalances(userId: string): Promise<Balances> {
  const [user, chips] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } }),
    getChipBalance(userId).catch(() => 0)
  ]);
  return { points: Math.max(0, user?.pointsBalance ?? 0), chips: Math.max(0, chips) };
}
