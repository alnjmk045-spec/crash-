import { prisma } from '@/lib/db';
import { getChipBalance } from '@/lib/chips';

/**
 * The two balances, and nothing else.
 *
 * A member has exactly two numbers: the points they earn (read here) and the
 * play points a game stakes (read from the chips module, which owns them). Every
 * screen that shows a number reads one of these two, so no screen can invent a
 * third, and nothing here writes or converts either balance.
 */
export type Balances = { points: number; chips: number };

export async function memberBalances(userId: string): Promise<Balances> {
  const [user, chips] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } }),
    getChipBalance(userId).catch(() => 0)
  ]);
  return { points: Math.max(0, user?.pointsBalance ?? 0), chips: Math.max(0, chips) };
}

/** The points a member earns. */
export const POINTS = { ar: 'نقاط', en: 'Points', glyph: '★' } as const;

/** What a game stakes. Never converts to money. */
export const PLAY = { ar: 'نقاط ترفيهية', en: 'Play points', glyph: '✦' } as const;
