import { ok, handleError } from '@/lib/http';
import { getCurrentUser } from '@/lib/auth';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';
import { eligibleGames, sessionsBySlug, windowOf } from '@/lib/games/tournaments-data';
import { badgesFor, rankStandings, recentWeeks, MIN_ENTRANTS_FOR_PLACES } from '@/lib/games/tournaments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BADGE_WEEKS = 8;

/**
 * This week's tournament for every skill game, plus the member's own rank and
 * badges. Public standings (other players' names or scores) are returned only
 * while the leaderboard flag is on; the owner switched it off on 2026-12-03.
 * No prizes, no points: a rank and a badge.
 */
export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    const weeks = recentWeeks(BADGE_WEEKS);
    const { from, to } = windowOf(weeks);
    const [games, bySlug] = await Promise.all([eligibleGames(), sessionsBySlug(from, to)]);
    const current = weeks[0]!;

    const tournaments = games.map((g) => {
      const standings = rankStandings(bySlug.get(g.slug) ?? [], current);
      const mine = me ? standings.find((s) => s.userId === me.id) : undefined;
      return {
        gameSlug: g.slug,
        titleAr: g.titleAr,
        titleEn: g.titleEn,
        icon: g.icon,
        startsAt: current.start.toISOString(),
        endsAt: current.end.toISOString(),
        entrants: standings.length,
        me: mine
          ? { rank: standings.length >= MIN_ENTRANTS_FOR_PLACES ? mine.rank : null, best: mine.best }
          : null,
        standings: LEADERBOARD_ENABLED && standings.length >= MIN_ENTRANTS_FOR_PLACES ? standings.slice(0, 10).map((s) => ({ userId: s.userId, rank: s.rank, best: s.best })) : null
      };
    });

    const badges = me
      ? badgesFor(me.id, bySlug, weeks).map((b) => ({ ...b, weekStart: b.weekStart.toISOString() }))
      : [];
    return ok({ prizes: false, minEntrantsForPlaces: MIN_ENTRANTS_FOR_PLACES, publicStandings: LEADERBOARD_ENABLED, tournaments, badges });
  } catch (e) {
    return handleError(e);
  }
}
