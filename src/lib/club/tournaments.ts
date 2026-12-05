import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';
import type { ClubGameKey, Prisma } from '@prisma/client';

/**
 * Tournaments are deliberately split into two kinds:
 *
 *  - FREE: no entry fee, no prize money. Anyone signed in can join, the board
 *    is a leaderboard of net result over the window. This is what ships today.
 *  - PAID: entry fee and/or prize pool. The model supports it, but joining is
 *    hard-blocked until the owner records a written approval and licensing
 *    review. There is no env flag that silently turns it on.
 */
export type TournamentKind = 'FREE' | 'PAID';

export const PAID_TOURNAMENTS_APPROVED = false;

export type TournamentSummary = {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  kind: string;
  game: ClubGameKey | null;
  entryFee: number;
  prizePool: number;
  status: string;
  startsAt: string;
  endsAt: string;
  minRounds: number;
  entries: number;
  joined: boolean;
  /** True when the tournament is joinable right now. */
  open: boolean;
  blockedReason: string | null;
};

function windowState(t: { status: string; startsAt: Date; endsAt: Date }) {
  const now = Date.now();
  if (t.status === 'CANCELLED') return 'CANCELLED';
  if (now < t.startsAt.getTime()) return 'SCHEDULED';
  if (now > t.endsAt.getTime()) return 'ENDED';
  return 'RUNNING';
}

/** Creates the rolling free tournaments if they do not exist yet. */
export async function ensureFreeTournaments() {
  const now = new Date();
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600 * 1000);
  const weekStart = new Date(dayStart.getTime() - ((dayStart.getUTCDay() + 6) % 7) * 24 * 3600 * 1000);
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 3600 * 1000);

  const slugDay = `daily-${dayStart.toISOString().slice(0, 10)}`;
  const slugWeek = `weekly-${weekStart.toISOString().slice(0, 10)}`;

  await prisma.clubTournament.upsert({
    where: { slug: slugDay },
    update: {},
    create: {
      slug: slugDay,
      titleAr: 'تحدي اليوم المجاني',
      titleEn: 'Daily Free Challenge',
      kind: 'FREE',
      entryFee: 0,
      prizePool: 0,
      status: 'SCHEDULED',
      startsAt: dayStart,
      endsAt: dayEnd,
      minRounds: 10
    }
  });

  await prisma.clubTournament.upsert({
    where: { slug: slugWeek },
    update: {},
    create: {
      slug: slugWeek,
      titleAr: 'تحدي الأسبوع المجاني',
      titleEn: 'Weekly Free Challenge',
      kind: 'FREE',
      entryFee: 0,
      prizePool: 0,
      status: 'SCHEDULED',
      startsAt: weekStart,
      endsAt: weekEnd,
      minRounds: 25
    }
  });
}

export async function listTournaments(accountId?: string): Promise<TournamentSummary[]> {
  await ensureFreeTournaments();
  const rows = await prisma.clubTournament.findMany({
    orderBy: [{ startsAt: 'desc' }],
    take: 30,
    include: {
      _count: { select: { entries: true } },
      entries: accountId ? { where: { accountId }, select: { id: true } } : false
    }
  });

  return rows.map((t) => {
    const state = windowState(t);
    const paid = t.kind === 'PAID';
    const blockedReason = paid && !PAID_TOURNAMENTS_APPROVED ? 'PAID_TOURNAMENTS_BLOCKED' : null;
    return {
      id: t.id,
      slug: t.slug,
      titleAr: t.titleAr,
      titleEn: t.titleEn,
      kind: t.kind,
      game: t.game,
      entryFee: t.entryFee,
      prizePool: t.prizePool,
      status: state,
      startsAt: t.startsAt.toISOString(),
      endsAt: t.endsAt.toISOString(),
      minRounds: t.minRounds,
      entries: t._count.entries,
      joined: Array.isArray(t.entries) ? t.entries.length > 0 : false,
      open: state === 'RUNNING' && !blockedReason,
      blockedReason
    };
  });
}

export async function joinTournament(accountId: string, slug: string) {
  const t = await prisma.clubTournament.findUnique({ where: { slug } });
  if (!t) throw new ApiError(404, 'البطولة غير موجودة / Tournament not found', 'NOT_FOUND');
  if (t.kind === 'PAID' && !PAID_TOURNAMENTS_APPROVED) {
    throw new ApiError(
      403,
      'البطولات المدفوعة غير مفعّلة / Paid tournaments are not enabled',
      'PAID_TOURNAMENTS_BLOCKED'
    );
  }
  const state = windowState(t);
  if (state !== 'RUNNING') {
    throw new ApiError(422, 'البطولة ليست مفتوحة الآن / Tournament is not open', 'NOT_OPEN', { state });
  }
  if (t.entryFee > 0) {
    // Even if a paid tournament is ever approved, the entry fee must go through
    // the same idempotent wallet path as a stake — never a direct balance write.
    throw new ApiError(422, 'رسوم الدخول غير مدعومة بعد / Entry fees not supported yet', 'ENTRY_FEE_UNSUPPORTED');
  }

  return prisma.clubTournamentEntry.upsert({
    where: { tournamentId_accountId: { tournamentId: t.id, accountId } },
    update: {},
    create: { tournamentId: t.id, accountId }
  });
}

export async function tournamentStandings(slug: string) {
  const t = await prisma.clubTournament.findUnique({ where: { slug } });
  if (!t) throw new ApiError(404, 'البطولة غير موجودة / Tournament not found', 'NOT_FOUND');

  const entries = await prisma.clubTournamentEntry.findMany({
    where: { tournamentId: t.id },
    orderBy: [{ net: 'desc' }, { rounds: 'desc' }],
    take: 50,
    include: { account: { select: { username: true, displayName: true } } }
  });

  return {
    tournament: {
      id: t.id,
      slug: t.slug,
      titleAr: t.titleAr,
      titleEn: t.titleEn,
      kind: t.kind,
      status: windowState(t),
      startsAt: t.startsAt.toISOString(),
      endsAt: t.endsAt.toISOString(),
      minRounds: t.minRounds,
      entryFee: t.entryFee,
      prizePool: t.prizePool
    },
    standings: entries.map((e, i) => ({
      rank: i + 1,
      username: e.account.displayName || e.account.username,
      rounds: e.rounds,
      turnover: e.turnover,
      net: e.net,
      bestMultiplier: e.bestMultiplier,
      flagged: e.flagged,
      qualified: e.rounds >= t.minRounds
    }))
  };
}

/**
 * Called inside the same transaction that settles a round. It only ever
 * aggregates numbers that the settlement already produced, so a tournament can
 * never invent a result or pay out on a round that did not happen.
 */
export async function recordTournamentProgress(
  tx: Prisma.TransactionClient,
  accountId: string,
  round: { game: ClubGameKey; stake: number; payout: number; multiplier: number }
) {
  const now = new Date();
  const open = await tx.clubTournament.findMany({
    where: {
      status: { not: 'CANCELLED' },
      startsAt: { lte: now },
      endsAt: { gte: now },
      OR: [{ game: null }, { game: round.game }]
    },
    select: { id: true }
  });
  if (open.length === 0) return;

  const net = round.payout - round.stake;
  for (const t of open) {
    const existing = await tx.clubTournamentEntry.findUnique({
      where: { tournamentId_accountId: { tournamentId: t.id, accountId } }
    });
    if (!existing) continue; // only joined players appear on the board

    const rounds = existing.rounds + 1;
    const turnover = existing.turnover + round.stake;
    const totalNet = existing.net + net;
    const bestMultiplier = Math.max(existing.bestMultiplier, round.multiplier);

    // Anti-cheat: a net result far above the total amount staked cannot come
    // from the published paytables. Flag it for a human instead of auto-paying.
    const suspicious = totalNet > turnover * 3 && totalNet > 0;
    const reason = suspicious ? 'NET_EXCEEDS_TURNOVER' : existing.flagReason;

    await tx.clubTournamentEntry.update({
      where: { id: existing.id },
      data: {
        rounds,
        turnover,
        net: totalNet,
        bestMultiplier,
        flagged: existing.flagged || suspicious,
        flagReason: reason
      }
    });
  }
}

export async function tournamentStats() {
  const [total, entries, flagged] = await Promise.all([
    prisma.clubTournament.count(),
    prisma.clubTournamentEntry.count(),
    prisma.clubTournamentEntry.count({ where: { flagged: true } })
  ]);
  return { total, entries, flagged };
}
