import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { tournamentEligible } from '@/lib/games/tournaments';
import { gameHealth } from '@/lib/games/monitor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Staff only. Per-game health for skill games from the last 7 days of recorded sessions. Read-only. */
export async function GET() {
  try {
    await requireStaff();
    const since = new Date(Date.now() - 7 * 86_400_000);
    const [games, rows] = await Promise.all([
      prisma.game.findMany({ where: { active: true }, select: { slug: true, titleAr: true, type: true } }),
      prisma.gameSession.findMany({
        where: { startedAt: { gte: since } },
        select: { status: true, score: true, maxScore: true, durationMs: true, startedAt: true, game: { select: { slug: true } } },
        take: 50000
      })
    ]);
    const skill = games.filter((g) => tournamentEligible(g.type) || g.type === 'DAILY_CHALLENGE');
    const sessions = rows.map((r) => ({ ...r, gameSlug: r.game.slug }));
    return ok({
      truncated: rows.length >= 50000,
      notCounted: 'submissions rejected by the server leave no record',
      games: gameHealth(skill.map((g) => g.slug), sessions).map((h) => ({
        ...h,
        titleAr: skill.find((g) => g.slug === h.slug)?.titleAr ?? h.slug
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
