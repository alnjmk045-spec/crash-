import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { CASINO_GAMES, CASINO_LIMITS, getOrCreateSeed } from '@/lib/casino';
import { getChipBalance } from '@/lib/chips';
import { getSettings } from '@/lib/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const settings = await getSettings();
    const seed = await getOrCreateSeed(user.id);
    const chipBalance = await getChipBalance(user.id);

    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);

    const [recent, today, bonus] = await Promise.all([
      prisma.casinoBet.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: {
          id: true,
          game: true,
          betPoints: true,
          payoutPoints: true,
          multiplier: true,
          status: true,
          outcome: true,
          createdAt: true
        }
      }),
      prisma.casinoBet.findMany({
        where: { userId: user.id, createdAt: { gte: since }, status: 'SETTLED' },
        select: { betPoints: true, payoutPoints: true }
      }),
      prisma.casinoLedger.findFirst({
        where: { userId: user.id, reason: 'DAILY_BONUS', createdAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) } },
        select: { createdAt: true }
      })
    ]);

    const staked = today.reduce((a, r) => a + r.betPoints, 0);
    const returned = today.reduce((a, r) => a + r.payoutPoints, 0);

    return ok({
      enabled: settings.casinoEnabled && settings.gamesEnabled,
      balance: chipBalance,
      limits: CASINO_LIMITS,
      games: CASINO_GAMES,
      seed: {
        serverSeedHash: seed.serverSeedHash,
        clientSeed: seed.clientSeed,
        nonce: seed.nonce,
        previousSeed: seed.previousSeed,
        previousHash: seed.previousHash
      },
      today: { staked, returned, net: returned - staked, rounds: today.length },
      dailyBonus: {
        available: !bonus,
        nextAt: bonus ? new Date(bonus.createdAt.getTime() + 24 * 3600 * 1000) : null
      },
      recent: recent.map((row) => row.game === 'CRASH' && row.status === 'ACTIVE'
        ? { ...row, outcome: { pending: true } }
        : row)
    });
  } catch (e) {
    return handleError(e);
  }
}
