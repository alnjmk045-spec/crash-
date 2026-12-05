import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { handleError, ok } from '@/lib/http';
import { clubMode } from '@/lib/club/compliance';
import { CLUB_GAMES } from '@/lib/club/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'games.read');

    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const [accounts, pendingDeposits, pendingWithdrawals, roundAgg, rounds24, walletAgg, agents, byGame] = await Promise.all([
      prisma.clubAccount.count(),
      prisma.clubDepositRequest.count({ where: { status: 'PENDING' } }),
      prisma.clubWithdrawalRequest.count({ where: { status: 'PENDING' } }),
      prisma.clubGameRound.aggregate({ where: { status: 'SETTLED' }, _count: true, _sum: { stake: true, payout: true } }),
      prisma.clubGameRound.count({ where: { createdAt: { gte: since } } }),
      prisma.clubWallet.aggregate({ _sum: { balance: true, locked: true } }),
      prisma.clubAgent.count({ where: { status: 'ACTIVE' } }),
      prisma.clubGameRound.groupBy({
        by: ['game'],
        where: { status: 'SETTLED' },
        _count: true,
        _sum: { stake: true, payout: true }
      })
    ]);

    const stake = roundAgg._sum.stake ?? 0;
    const payout = roundAgg._sum.payout ?? 0;

    return ok({
      mode: clubMode(),
      accounts,
      activeAgents: agents,
      pendingDeposits,
      pendingWithdrawals,
      rounds: roundAgg._count,
      rounds24h: rounds24,
      totalStake: stake,
      totalPayout: payout,
      // Positive = house margin. Never presented as profit to players.
      houseMargin: stake - payout,
      liability: walletAgg._sum.balance ?? 0,
      lockedFunds: walletAgg._sum.locked ?? 0,
      byGame: CLUB_GAMES.map((g) => {
        const row = byGame.find((r) => r.game === g.game);
        return {
          slug: g.slug,
          game: g.game,
          titleEn: g.titleEn,
          rounds: row?._count ?? 0,
          stake: row?._sum.stake ?? 0,
          payout: row?._sum.payout ?? 0
        };
      })
    });
  } catch (e) {
    return handleError(e);
  }
}
