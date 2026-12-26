import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';
import { creditChips, debitChips } from '@/lib/chips';
import { CASINO_LIMITS, floats, getOrCreateSeed, validateBet } from '@/lib/casino';
import { multiplierAt, msToReach, normalizeCrashPoint, toCents } from '@/lib/club/crash';
import { BETTING_MS, roundCrashPoint, roundDurationMs, roundStartMs, roundView } from '@/lib/casino/crash-round';

/**
 * A live crash round: the player presses while the rise is climbing and the
 * server prices that press from its own clock.
 *
 * The rules this file keeps:
 *  - The crash point comes from a nonce nobody has spent yet, and it is stored
 *    in CasinoBet.state, the private column. CasinoBet.outcome stays empty
 *    until the round is over, so no reader of the public column can learn where
 *    the rise ends.
 *  - The curve is the shared one in lib/club/crash.ts. The server prices with
 *    it and the client animates with it, so the number on screen is the number
 *    that gets paid.
 *  - Reads never settle. Only a cash-out and the sweep at the start of the next
 *    round write a result.
 */

/** The same ceiling the club crash uses, so no round can run for minutes. */
const MAX_CRASH_POINT = 500;
const MAX_DAILY_LOSS = CASINO_LIMITS.maxDailyLoss;

type CrashState = {
  crashPoint: number;
  startedAtMs: number;
  durationMs: number;
  serverSeed: string;
  /** The shared round this bet joined. */
  roundId?: number;
};

export type CrashActive = {
  status: 'active';
  betId: string;
  bet: number;
  balance: number;
  startedAt: number;
  /** The server's clock at the moment of this answer, so the client can correct its own skew. */
  serverNow: number;
  crashed: boolean;
  /** Revealed only once the rise is over. */
  crashPoint?: number;
  /** The shared round this bet belongs to. */
  roundId?: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
};

export type CrashSettled = {
  status: 'settled';
  betId: string;
  bet: number;
  balance: number;
  payout: number;
  multiplier: number;
  serverNow: number;
  outcome: {
    crashPoint?: number;
    serverSeed?: string;
    serverSeedHash?: string;
    clientSeed?: string;
    nonce?: number;
  };
};

function stateOf(value: unknown): CrashState {
  if (!value || typeof value !== 'object') throw new ApiError(500, 'بيانات الجولة غير صالحة', 'BAD_CRASH_STATE');
  const v = value as Partial<CrashState>;
  if (
    typeof v.crashPoint !== 'number' ||
    typeof v.startedAtMs !== 'number' ||
    typeof v.durationMs !== 'number' ||
    typeof v.serverSeed !== 'string'
  ) {
    throw new ApiError(500, 'بيانات الجولة غير صالحة', 'BAD_CRASH_STATE');
  }
  return { crashPoint: v.crashPoint, startedAtMs: v.startedAtMs, durationMs: v.durationMs, serverSeed: v.serverSeed };
}

/**
 * The bet route spends seed.nonce + 1 and then stores it, so the stored value is
 * always a nonce that has already been used. A new round has to take the next
 * one, exactly the way the bet route does, or its outcome is drawn from a float
 * the player has already seen the effect of.
 */
export function nextCrashNonce(storedNonce: number): number {
  return storedNonce + 1;
}

/** The crash point for one nonce of the player's provably-fair stream. */
export function crashPointFor(serverSeed: string, clientSeed: string, nonce: number): number {
  const r = floats(serverSeed, clientSeed, nonce, 1)[0];
  const raw = Math.floor((0.99 / (1 - r)) * 100) / 100;
  return normalizeCrashPoint(Math.min(MAX_CRASH_POINT, raw));
}

async function dailyLoss(userId: string): Promise<number> {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const rows = await prisma.casinoBet.aggregate({
    where: { userId, createdAt: { gte: since }, status: 'SETTLED' },
    _sum: { betPoints: true, payoutPoints: true }
  });
  return Math.max(0, (rows._sum.betPoints ?? 0) - (rows._sum.payoutPoints ?? 0));
}

async function balanceOf(userId: string): Promise<number> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { casinoBalance: true } });
  return user.casinoBalance;
}

function settledFrom(row: {
  id: string;
  betPoints: number;
  payoutPoints: number;
  multiplier: number;
  outcome: unknown;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}, balance: number): CrashSettled {
  const o = (row.outcome ?? {}) as Record<string, unknown>;
  return {
    status: 'settled',
    betId: row.id,
    bet: row.betPoints,
    balance,
    payout: row.payoutPoints,
    multiplier: row.multiplier,
    serverNow: Date.now(),
    outcome: {
      crashPoint: typeof o.crashPoint === 'number' ? o.crashPoint : undefined,
      serverSeed: typeof o.serverSeed === 'string' ? o.serverSeed : undefined,
      serverSeedHash: row.serverSeedHash,
      clientSeed: row.clientSeed,
      nonce: row.nonce
    }
  };
}

function activeFrom(
  row: { id: string; betPoints: number; serverSeedHash: string; clientSeed: string; nonce: number },
  state: CrashState,
  balance: number
): CrashActive {
  const elapsed = Math.max(0, Date.now() - state.startedAtMs);
  const crashed = elapsed >= state.durationMs;
  return {
    status: 'active',
    betId: row.id,
    bet: row.betPoints,
    balance,
    startedAt: state.startedAtMs,
    serverNow: Date.now(),
    crashed,
    crashPoint: crashed ? state.crashPoint : undefined,
    serverSeedHash: row.serverSeedHash,
    clientSeed: row.clientSeed,
    nonce: row.nonce
  };
}

export async function startCrashRound(userId: string, bet: number, requestId: string): Promise<CrashActive> {
  validateBet(bet);
  if ((await dailyLoss(userId)) + bet > MAX_DAILY_LOSS) {
    throw new ApiError(429, 'وصلت إلى حد الخسارة اليومي', 'DAILY_LOSS_LIMIT');
  }

  const prior = await prisma.casinoBet.findUnique({ where: { idempotencyKey: requestId } });
  if (prior) {
    if (prior.userId !== userId) throw new ApiError(409, 'معرّف الطلب مستخدم بالفعل', 'DUPLICATE_CRASH_REQUEST');
    if (prior.game === 'CRASH' && prior.status === 'ACTIVE') {
      return activeFrom(prior, stateOf(prior.state), await balanceOf(userId));
    }
    throw new ApiError(409, 'معرّف الطلب مستخدم بالفعل', 'DUPLICATE_CRASH_REQUEST');
  }

  // A round left open by a closed tab is a loss: the player never pressed.
  const open = await prisma.casinoBet.findFirst({
    where: { userId, game: 'CRASH', status: 'ACTIVE' },
    select: { id: true }
  });
  if (open) {
    const swept = await settleRound(userId, open.id, false);
    if (swept.status === 'active') throw new ApiError(409, 'لديك جولة كراش مفتوحة بالفعل', 'CRASH_ALREADY_ACTIVE');
  }

  // Bets join the round that is counting down. A player who misses the window
  // waits for the next one, which is what makes the rhythm shared.
  const view = roundView();
  if (view.phase !== 'betting') {
    throw new ApiError(409, 'الجولة بدأت خلاص، استنى العدّ الجاي', 'ROUND_IN_PROGRESS');
  }
  const roundId = view.roundId;

  const seed = await getOrCreateSeed(userId);
  const nonce = nextCrashNonce(seed.nonce);
  // The point belongs to the round, not to the player: everyone in this round
  // meets the same one. It is fixed from the round id before any bet lands.
  const crashPoint = roundCrashPoint(roundId);
  const durationMs = roundDurationMs(roundId);
  const startedAtMs = roundStartMs(roundId) + BETTING_MS;

  return prisma.$transaction(
    async (tx) => {
      // Spend the nonce with a compare-and-set, so two rounds cannot share one.
      const spent = await tx.casinoSeed.updateMany({
        where: { userId, nonce: seed.nonce },
        data: { nonce }
      });
      if (spent.count !== 1) throw new ApiError(409, 'بدأت جولة أخرى؛ حدّث الصفحة وحاول مجددًا', 'CRASH_SEED_CONFLICT');

      const row = await tx.casinoBet.create({
        data: {
          userId,
          game: 'CRASH',
          betPoints: bet,
          payoutPoints: 0,
          multiplier: 0,
          status: 'ACTIVE',
          outcome: {},
          state: { crashPoint, startedAtMs, durationMs, serverSeed: seed.serverSeed, roundId },
          serverSeedHash: seed.serverSeedHash,
          clientSeed: seed.clientSeed,
          nonce,
          idempotencyKey: requestId
        }
      });
      const balance = await debitChips(tx, userId, bet, 'BET', { refId: row.id, note: 'Crash stake' });
      return {
        status: 'active' as const,
        betId: row.id,
        bet,
        balance,
        startedAt: startedAtMs,
        serverNow: Date.now(),
        crashed: false,
        roundId,
        serverSeedHash: seed.serverSeedHash,
        clientSeed: seed.clientSeed,
        nonce
      };
    },
    { isolationLevel: 'Serializable' }
  );
}

async function settleRound(userId: string, betId: string, cashOut: boolean): Promise<CrashActive | CrashSettled> {
  return prisma.$transaction(
    async (tx) => {
      const row = await tx.casinoBet.findFirst({ where: { id: betId, userId, game: 'CRASH' } });
      if (!row) throw new ApiError(404, 'الجولة غير موجودة', 'CRASH_NOT_FOUND');
      if (row.status !== 'ACTIVE') return settledFrom(row, await balanceOf(userId));

      const state = stateOf(row.state);
      const elapsed = Math.max(0, Date.now() - state.startedAtMs);
      const crashed = elapsed >= state.durationMs;
      if (!cashOut && !crashed) return activeFrom(row, state, await balanceOf(userId));

      const multiplier = !crashed && cashOut ? Math.max(1, toCents(multiplierAt(elapsed))) : 0;
      const payout = multiplier > 0 ? Math.min(CASINO_LIMITS.maxPayout, Math.floor(row.betPoints * multiplier)) : 0;

      const won = await tx.casinoBet.updateMany({
        where: { id: row.id, userId, status: 'ACTIVE' },
        data: {
          status: 'SETTLED',
          payoutPoints: payout,
          multiplier,
          settledAt: new Date(),
          outcome: {
            crashPoint: state.crashPoint,
            cashOutMultiplier: multiplier,
            serverSeed: state.serverSeed,
            settledAtMs: Date.now()
          }
        }
      });
      if (won.count !== 1) {
        const latest = await tx.casinoBet.findUniqueOrThrow({ where: { id: row.id } });
        return settledFrom(latest, await balanceOf(userId));
      }
      const balance =
        payout > 0
          ? await creditChips(tx, userId, payout, 'WIN', { refId: row.id, note: 'Crash payout' })
          : await balanceOf(userId);
      return {
        status: 'settled' as const,
        betId: row.id,
        bet: row.betPoints,
        balance,
        payout,
        multiplier,
        serverNow: Date.now(),
        outcome: {
          crashPoint: state.crashPoint,
          serverSeed: state.serverSeed,
          serverSeedHash: row.serverSeedHash,
          clientSeed: row.clientSeed,
          nonce: row.nonce
        }
      };
    },
    { isolationLevel: 'Serializable' }
  );
}

export function cashOutCrashRound(userId: string, betId: string) {
  return settleRound(userId, betId, true);
}

/** A read. It never writes: a round only ends on a press or on the next round's sweep. */
export async function readCrashRound(userId: string, betId: string): Promise<CrashActive | CrashSettled> {
  const row = await prisma.casinoBet.findFirst({ where: { id: betId, userId, game: 'CRASH' } });
  if (!row) throw new ApiError(404, 'الجولة غير موجودة', 'CRASH_NOT_FOUND');
  const balance = await balanceOf(userId);
  if (row.status !== 'ACTIVE') return settledFrom(row, balance);
  return activeFrom(row, stateOf(row.state), balance);
}

export async function getActiveCrashRound(userId: string): Promise<CrashActive | null> {
  const row = await prisma.casinoBet.findFirst({
    where: { userId, game: 'CRASH', status: 'ACTIVE' },
    orderBy: { createdAt: 'desc' }
  });
  if (!row) return null;
  return activeFrom(row, stateOf(row.state), await balanceOf(userId));
}
