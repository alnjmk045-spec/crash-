import { prisma } from '@/lib/db';
import { V5_GAMES } from '@/lib/v5/games';

/**
 * Real floor signals: how many players each game had in the last hour, and the
 * biggest payouts that actually landed. Both come from settled rounds, so the
 * floor can never show a number that no one played.
 */

export type FloorSignals = {
  live: Record<string, number>;
  winners: { game: string; amount: number; at: string }[];
};

const SLUG_BY_KIND = new Map(V5_GAMES.filter((g) => g.casinoKind).map((g) => [g.casinoKind as string, g.slug]));
const TITLE_BY_SLUG = new Map(V5_GAMES.map((g) => [g.slug, g.titleAr]));

export async function floorSignals(): Promise<FloorSignals> {
  try {
    const since = new Date(Date.now() - 60 * 60 * 1000);
    const [counts, wins] = await Promise.all([
      prisma.casinoBet.groupBy({
        by: ['userId', 'game'],
        where: { createdAt: { gte: since } },
        _count: { _all: true }
      }),
      prisma.casinoBet.findMany({
        where: { createdAt: { gte: new Date(Date.now() - 6 * 60 * 60 * 1000) }, payoutPoints: { gt: 0 } },
        orderBy: { payoutPoints: 'desc' },
        take: 12,
        select: { game: true, payoutPoints: true, betPoints: true, createdAt: true }
      })
    ]);

    const players = new Map<string, Set<string>>();
    for (const row of counts) {
      const slug = SLUG_BY_KIND.get(row.game);
      if (!slug) continue;
      const set = players.get(slug) ?? new Set<string>();
      set.add(row.userId);
      players.set(slug, set);
    }

    const live: Record<string, number> = {};
    for (const [slug, set] of players) live[slug] = set.size;

    const winners = wins
      .filter((w) => w.payoutPoints >= w.betPoints * 2)
      .map((w) => ({
        game: TITLE_BY_SLUG.get(SLUG_BY_KIND.get(w.game) ?? '') ?? w.game,
        amount: w.payoutPoints,
        at: w.createdAt.toISOString()
      }));

    return { live, winners };
  } catch {
    return { live: {}, winners: [] };
  }
}
