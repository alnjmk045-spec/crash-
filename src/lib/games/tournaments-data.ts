import { prisma } from '@/lib/db';
import { tournamentEligible, type Week, type WeekSession } from '@/lib/games/tournaments';
import { ARCADE_GAMES_ENABLED } from '@/lib/feature-flags';

/** Verified skill sessions in [from, to), grouped by game slug. Read-only. */
export async function sessionsBySlug(from: Date, to: Date): Promise<Map<string, WeekSession[]>> {
  const rows = await prisma.gameSession
    .findMany({
      where: { status: 'SUBMITTED', submittedAt: { gte: from, lt: to }, game: { active: true } },
      select: { userId: true, score: true, submittedAt: true, game: { select: { slug: true, type: true } } },
      orderBy: { submittedAt: 'asc' },
      take: 20000
    })
    .catch(() => []);
  const out = new Map<string, WeekSession[]>();
  for (const r of rows) {
    if (!r.submittedAt || (!ARCADE_GAMES_ENABLED && r.game.type === 'ARCADE') || !tournamentEligible(r.game.type)) continue;
    const list = out.get(r.game.slug) ?? [];
    list.push({ userId: r.userId, score: r.score, submittedAt: r.submittedAt });
    out.set(r.game.slug, list);
  }
  return out;
}

export async function eligibleGames() {
  const rows = await prisma.game.findMany({
    where: { active: true },
    select: { slug: true, titleAr: true, titleEn: true, icon: true, type: true },
    orderBy: { createdAt: 'asc' }
  });
  return rows.filter((g) => (ARCADE_GAMES_ENABLED || g.type !== 'ARCADE') && tournamentEligible(g.type));
}

export function windowOf(weeks: Week[]): { from: Date; to: Date } {
  return { from: weeks[weeks.length - 1]!.start, to: weeks[0]!.end };
}
