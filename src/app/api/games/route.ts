import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';
import { getSettings } from '@/lib/settings';
import { ARCADE_GAMES_ENABLED } from '@/lib/feature-flags';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getSettings();
    if (!settings.gamesEnabled) return ok({ items: [], disabled: true });
    const games = await prisma.game.findMany({
      where: { active: true, ...(ARCADE_GAMES_ENABLED ? {} : { type: { not: 'ARCADE' as const } }) },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        slug: true,
        titleAr: true,
        titleEn: true,
        description: true,
        type: true,
        icon: true,
        pointsReward: true,
        _count: { select: { sessions: true } }
      }
    });
    return ok({ items: games, disabled: false });
  } catch (e) {
    return handleError(e);
  }
}
