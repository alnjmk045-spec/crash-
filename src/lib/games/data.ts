import { prisma } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { ensureGames } from '@/lib/games/ensure';
import { ARCADE_GAMES_ENABLED } from '@/lib/feature-flags';
import {
  buildLibrary,
  type BetRow,
  type GameRow,
  type LibraryFilter,
  type SessionRow
} from '@/lib/games/library';

/** Read-only queries for the games library. Nothing here writes to a balance. */

export async function casinoVisible(): Promise<boolean> {
  const s = await getSettings().catch(() => null);
  return s?.casinoEnabled === true;
}

export async function loadGameRows(): Promise<GameRow[]> {
  await ensureGames();
  const rows = await prisma.game.findMany({
    where: { active: true, ...(ARCADE_GAMES_ENABLED ? {} : { type: { not: 'ARCADE' as const } }) },
    select: {
      slug: true,
      titleAr: true,
      titleEn: true,
      description: true,
      type: true,
      icon: true,
      pointsReward: true,
      active: true,
      createdAt: true
    },
    orderBy: { createdAt: 'asc' }
  });
  return rows;
}

export async function loadLibrary(filter: Omit<LibraryFilter, 'casinoEnabled'>) {
  const [rows, casinoEnabled] = await Promise.all([loadGameRows(), casinoVisible()]);
  return buildLibrary(rows, { ...filter, casinoEnabled });
}

export async function favouriteSlugs(userId: string): Promise<string[]> {
  const rows = await prisma.gameFavorite
    .findMany({ where: { userId, ...(ARCADE_GAMES_ENABLED ? {} : { game: { type: { not: 'ARCADE' as const } } }) }, orderBy: { createdAt: 'desc' }, select: { gameSlug: true } })
    .catch(() => []);
  return rows.map((r) => r.gameSlug);
}

export async function loadSessions(userId: string, take = 300): Promise<SessionRow[]> {
  const rows = await prisma.gameSession
    .findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      take,
      select: {
        status: true,
        score: true,
        maxScore: true,
        durationMs: true,
        startedAt: true,
        submittedAt: true,
        game: { select: { slug: true } }
      }
    })
    .catch(() => []);
  return rows.map((r) => ({
    gameSlug: r.game.slug,
    status: r.status,
    score: r.score,
    maxScore: r.maxScore,
    durationMs: r.durationMs,
    startedAt: r.startedAt,
    submittedAt: r.submittedAt
  }));
}

export async function loadBets(userId: string, take = 200): Promise<BetRow[]> {
  const rows = await prisma.casinoBet
    .findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take,
      select: { game: true, betPoints: true, payoutPoints: true, status: true, createdAt: true }
    })
    .catch(() => []);
  return rows.map((r) => ({ ...r, game: String(r.game) }));
}
