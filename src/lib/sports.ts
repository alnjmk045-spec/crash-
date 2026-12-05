import { prisma } from './db';
import { ApiError } from './http';
import { applyEntry, ensureAccounts } from './wallet';

/**
 * FORTRESS SPORTS — demo-only sportsbook.
 *
 * Stakes are DEMO credits only. There is no cash path here: no deposits, no
 * withdrawals, no real-money settlement. Odds are stored per event and frozen
 * into the prediction at the moment the pick is placed, so later odds moves
 * cannot change a settled bet.
 */

export const SPORTS_LIMITS = {
  minStake: 10,
  maxStake: 2_000,
  maxOpenPerUser: 20
} as const;

export type Pick = 'HOME' | 'DRAW' | 'AWAY';

export function oddsFor(event: { oddsHome: number; oddsDraw: number; oddsAway: number }, pick: Pick) {
  if (pick === 'HOME') return event.oddsHome;
  if (pick === 'DRAW') return event.oddsDraw;
  return event.oddsAway;
}

export async function listEvents() {
  const rows = await prisma.sportsEvent.findMany({
    where: { status: { in: ['SCHEDULED', 'LIVE'] } },
    orderBy: { startsAt: 'asc' },
    take: 60,
    select: {
      id: true,
      league: true,
      leagueAr: true,
      homeTeam: true,
      awayTeam: true,
      startsAt: true,
      oddsHome: true,
      oddsDraw: true,
      oddsAway: true,
      status: true,
      homeScore: true,
      awayScore: true
    }
  });
  const cutoff = Date.now() - 3 * 3600_000;
  return rows.filter((r) => r.status === 'LIVE' || r.startsAt.getTime() >= cutoff);
}

export async function placePrediction(userId: string, eventId: string, pick: Pick, stake: number) {
  if (!Number.isInteger(stake) || stake < SPORTS_LIMITS.minStake) {
    throw new ApiError(422, `الحد الأدنى للرهان ${SPORTS_LIMITS.minStake} نقطة تجربة`, 'STAKE_TOO_LOW');
  }
  if (stake > SPORTS_LIMITS.maxStake) {
    throw new ApiError(422, `الحد الأقصى للرهان ${SPORTS_LIMITS.maxStake} نقطة تجربة`, 'STAKE_TOO_HIGH');
  }

  await ensureAccounts(userId);

  const open = await prisma.sportsPrediction.count({ where: { userId, status: 'PENDING' } });
  if (open >= SPORTS_LIMITS.maxOpenPerUser) {
    throw new ApiError(429, 'لديك عدد كبير من التوقعات المفتوحة', 'TOO_MANY_OPEN');
  }

  const event = await prisma.sportsEvent.findUnique({ where: { id: eventId } });
  if (!event) throw new ApiError(404, 'المباراة غير موجودة', 'EVENT_NOT_FOUND');
  if (event.status !== 'SCHEDULED' && event.status !== 'LIVE') {
    throw new ApiError(422, 'هذه المباراة مغلقة للتوقعات', 'EVENT_CLOSED');
  }
  if (event.startsAt.getTime() < Date.now() - 3 * 3600_000) {
    throw new ApiError(422, 'بدأت المباراة بالفعل', 'EVENT_STARTED');
  }

  const odds = oddsFor(event, pick);
  if (!Number.isFinite(odds) || odds < 1.01) {
    throw new ApiError(422, 'الاحتمالات غير متاحة لهذا الاختيار', 'BAD_ODDS');
  }

  const prediction = await prisma.sportsPrediction.create({
    data: { userId, eventId, pick, stake, odds },
    select: { id: true, pick: true, stake: true, odds: true, status: true, createdAt: true }
  });

  // Debit the DEMO ledger after the row exists; if the debit fails the
  // prediction is removed so we never hold a bet that was not paid for.
  try {
    await applyEntry({
      userId,
      kind: 'DEMO',
      delta: -stake,
      reason: 'SPORTS_STAKE',
      refType: 'sports',
      refId: prediction.id,
      // One stake per prediction, ever — even if placement is retried.
      idempotencyKey: `sports-stake:${prediction.id}`,
      note: `توقع ${pick} على ${event.homeTeam} × ${event.awayTeam}`
    });
  } catch (e) {
    await prisma.sportsPrediction.delete({ where: { id: prediction.id } }).catch(() => {});
    throw e;
  }

  return { prediction, event: { id: event.id, homeTeam: event.homeTeam, awayTeam: event.awayTeam } };
}

/** Admin/cron settlement. Pays winners from the DEMO ledger at frozen odds. */
export async function settleEvent(eventId: string, homeScore: number, awayScore: number) {
  if (!Number.isInteger(homeScore) || !Number.isInteger(awayScore) || homeScore < 0 || awayScore < 0) {
    throw new ApiError(422, 'نتيجة غير صالحة', 'BAD_SCORE');
  }
  const event = await prisma.sportsEvent.findUnique({ where: { id: eventId } });
  if (!event) throw new ApiError(404, 'المباراة غير موجودة', 'EVENT_NOT_FOUND');
  if (event.status === 'SETTLED') throw new ApiError(422, 'تمت تسوية المباراة بالفعل', 'ALREADY_SETTLED');

  const winner: Pick = homeScore > awayScore ? 'HOME' : homeScore < awayScore ? 'AWAY' : 'DRAW';
  const predictions = await prisma.sportsPrediction.findMany({
    where: { eventId, status: 'PENDING' },
    select: { id: true, userId: true, pick: true, stake: true, odds: true }
  });

  const result = await prisma.$transaction(async (tx) => {
    await tx.sportsEvent.update({
      where: { id: eventId },
      data: { status: 'SETTLED', homeScore, awayScore, settledAt: new Date() }
    });
    let paid = 0;
    let won = 0;
    for (const p of predictions) {
      if (p.pick === winner) {
        const payout = Math.floor(p.stake * p.odds);
        await tx.sportsPrediction.update({
          where: { id: p.id },
          data: { status: 'WON', payout, settledAt: new Date() }
        });
        paid += payout;
        won++;
      } else {
        await tx.sportsPrediction.update({
          where: { id: p.id },
          data: { status: 'LOST', payout: 0, settledAt: new Date() }
        });
      }
    }
    return { settled: predictions.length, won, paid };
  });

  // Credit winners outside the row transaction so each credit is its own
  // auditable ledger entry.
  for (const p of predictions) {
    if (p.pick !== winner) continue;
    const payout = Math.floor(p.stake * p.odds);
    if (payout <= 0) continue;
    await applyEntry({
      userId: p.userId,
      kind: 'DEMO',
      delta: payout,
      reason: 'SPORTS_WIN',
      refType: 'sports',
      refId: p.id,
      // A settlement run must never pay the same winning prediction twice.
      idempotencyKey: `sports-win:${p.id}`,
      note: `فوز توقع على ${event.homeTeam} × ${event.awayTeam}`
    });
  }

  return { eventId, winner, homeScore, awayScore, ...result };
}

export async function myPredictions(userId: string, take = 30) {
  return prisma.sportsPrediction.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take,
    include: {
      event: {
        select: {
          homeTeam: true,
          awayTeam: true,
          league: true,
          leagueAr: true,
          startsAt: true,
          status: true,
          homeScore: true,
          awayScore: true
        }
      }
    }
  });
}
