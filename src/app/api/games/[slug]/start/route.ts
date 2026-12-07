import { randomBytes } from 'crypto';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, clientIp, ApiError } from '@/lib/http';
import { publicConfig, maxScoreFor } from '@/lib/games';
import { hashIp } from '@/lib/antifraud';
import { getSettings } from '@/lib/settings';
import { checkRateLimit } from '@/lib/rate-limit';
import { ensureGames } from '@/lib/games/ensure';

export const runtime = 'nodejs';

type Params = { params: { slug: string } };

export async function POST(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    await ensureGames().catch(() => null);
    const settings = await getSettings();
    if (!settings.gamesEnabled) throw new ApiError(403, 'قسم الألعاب متوقف حاليًا', 'GAMES_DISABLED');
    await checkRateLimit(`game-start:${user.id}`, 60, 3600);

    const game = await prisma.game.findUnique({ where: { slug: params.slug } });
    if (!game || !game.active) throw new ApiError(404, 'اللعبة غير موجودة', 'NOT_FOUND');

    if (game.type === 'DAILY_CHALLENGE') {
      const dayStart = new Date();
      dayStart.setUTCHours(0, 0, 0, 0);
      const already = await prisma.gameSession.findFirst({
        where: { gameId: game.id, userId: user.id, startedAt: { gte: dayStart } }
      });
      if (already) throw new ApiError(409, 'شاركت في تحدي اليوم بالفعل، عد غدًا', 'DAILY_ALREADY_PLAYED');
    }

    const token = randomBytes(24).toString('hex');
    const session = await prisma.gameSession.create({
      data: {
        gameId: game.id,
        userId: user.id,
        token,
        maxScore: maxScoreFor(game),
        expiresAt: new Date(Date.now() + 1000 * 60 * 15),
        ipHash: hashIp(clientIp(req))
      }
    });

    return ok({
      sessionToken: session.token,
      expiresAt: session.expiresAt,
      maxScore: session.maxScore,
      game: {
        slug: game.slug,
        titleAr: game.titleAr,
        titleEn: game.titleEn,
        type: game.type,
        pointsReward: game.pointsReward,
        config: publicConfig(game)
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
