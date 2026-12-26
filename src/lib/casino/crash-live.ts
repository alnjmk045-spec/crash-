import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';
import { debitChips, creditChips } from '@/lib/chips';
import { CASINO_LIMITS, floats, getOrCreateSeed } from '@/lib/casino';

const GROWTH_RATE = 0.12;
const MAX_DAILY_LOSS = CASINO_LIMITS.maxDailyLoss;

type CrashOutcome = {
  crashPoint: number;
  startedAtMs: number;
  durationMs: number;
  serverSeed: string;
};

function outcomeOf(value: unknown): CrashOutcome {
  if (!value || typeof value !== 'object') throw new ApiError(500, 'بيانات الجولة غير صالحة', 'BAD_CRASH_STATE');
  const v = value as Partial<CrashOutcome>;
  if (typeof v.crashPoint !== 'number' || typeof v.startedAtMs !== 'number' ||
      typeof v.durationMs !== 'number' || typeof v.serverSeed !== 'string') {
    throw new ApiError(500, 'بيانات الجولة غير صالحة', 'BAD_CRASH_STATE');
  }
  return v as CrashOutcome;
}

function crashPointFor(seed: string, clientSeed: string, nonce: number) {
  const r = floats(seed, clientSeed, nonce, 1)[0];
  return Math.max(1, Math.floor((0.99 / (1 - r)) * 100) / 100);
}

async function dailyLoss(userId: string) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const rows = await prisma.casinoBet.aggregate({
    where: { userId, createdAt: { gte: since }, status: 'SETTLED' },
    _sum: { betPoints: true, payoutPoints: true }
  });
  return Math.max(0, (rows._sum.betPoints ?? 0) - (rows._sum.payoutPoints ?? 0));
}

export async function startCrashRound(userId: string, bet: number, requestId: string) {
  if (!Number.isInteger(bet) || bet < CASINO_LIMITS.minBet || bet > CASINO_LIMITS.maxBet) {
    throw new ApiError(422, 'قيمة الرهان خارج الحدود المسموحة', 'BAD_BET');
  }
  if (await dailyLoss(userId) + bet > MAX_DAILY_LOSS) {
    throw new ApiError(422, 'وصلت إلى حد الخسارة اليومي', 'DAILY_LOSS_LIMIT');
  }
  const prior = await prisma.casinoBet.findUnique({ where: { idempotencyKey: requestId } });
  if (prior && prior.userId === userId && prior.game === 'CRASH' && prior.status === 'ACTIVE') {
    const state = outcomeOf(prior.outcome);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { casinoBalance: true } });
    return { status: 'active' as const, betId: prior.id, bet: prior.betPoints, balance: user.casinoBalance, startedAt: state.startedAtMs, serverSeedHash: prior.serverSeedHash, clientSeed: prior.clientSeed, nonce: prior.nonce };
  }
  if (prior) throw new ApiError(409, 'معرّف الطلب مستخدم بالفعل', 'DUPLICATE_CRASH_REQUEST');
  const seed = await getOrCreateSeed(userId);
  const existing = await prisma.casinoBet.findFirst({
    where: { userId, game: 'CRASH', status: 'ACTIVE' },
    select: { id: true }
  });
  if (existing) {\n    const settled = await settleRound(userId, existing.id, false);\n    if (settled.status === 'active') throw new ApiError(409, 'لديك جولة كراش مفتوحة بالفعل', 'CRASH_ALREADY_ACTIVE');\n  }

  const startedAtMs = Date.now();
  const crashPoint = crashPointFor(seed.serverSeed, seed.clientSeed, seed.nonce);
  const durationMs = crashPoint <= 1 ? 0 : Math.ceil((Math.log(crashPoint) / GROWTH_RATE) * 1000);

  return prisma.$transaction(async (tx) => {
    const lock = await tx.casinoSeed.updateMany({
      where: { userId, nonce: seed.nonce },
      data: { nonce: { increment: 1 } }
    });
    if (lock.count !== 1) throw new ApiError(409, 'بدأت جولة أخرى؛ حدّث الصفحة وحاول مجددًا', 'CRASH_SEED_CONFLICT');

    const active = await tx.casinoBet.findFirst({
      where: { userId, game: 'CRASH', status: 'ACTIVE' },
      select: { id: true }
    });
    if (active) throw new ApiError(409, 'لديك جولة كراش مفتوحة بالفعل', 'CRASH_ALREADY_ACTIVE');

    const row = await tx.casinoBet.create({
      data: {
        userId,
        game: 'CRASH',
        betPoints: bet,
        payoutPoints: 0,
        multiplier: 0,
        status: 'ACTIVE',
        outcome: { crashPoint, startedAtMs, durationMs, serverSeed: seed.serverSeed },
        serverSeedHash: seed.serverSeedHash,
        clientSeed: seed.clientSeed,
        nonce: seed.nonce,
        idempotencyKey: requestId
      }
    });
    const balance = await debitChips(tx, userId, bet, 'BET', { refId: row.id, note: 'Crash stake' });
    return { status: 'active' as const, betId: row.id, bet, balance, startedAt: startedAtMs, serverSeedHash: seed.serverSeedHash, clientSeed: seed.clientSeed, nonce: seed.nonce };
  }, { isolationLevel: 'Serializable' });
}

async function settleRound(userId: string, betId: string, cashOut: boolean) {
  return prisma.$transaction(async (tx) => {
    const row = await tx.casinoBet.findFirst({
      where: { id: betId, userId, game: 'CRASH' }
    });
    if (!row) throw new ApiError(404, 'الجولة غير موجودة', 'CRASH_NOT_FOUND');
    if (row.status !== 'ACTIVE') {
      const balance = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { casinoBalance: true } });
      return { status: 'settled' as const, balance: balance.casinoBalance, bet: row.betPoints, payout: row.payoutPoints, multiplier: row.multiplier, outcome: row.outcome };
    }

    const outcome = outcomeOf(row.outcome);
    const elapsed = Math.max(0, Date.now() - outcome.startedAtMs);
    const crashed = elapsed >= outcome.durationMs;
    if (!cashOut && !crashed) {
      const balance = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { casinoBalance: true } });
      return { status: 'active' as const, balance: balance.casinoBalance, bet: row.betPoints, startedAt: outcome.startedAtMs };
    }

    const multiplier = !crashed && cashOut
      ? Math.max(1, Math.floor(Math.exp(GROWTH_RATE * elapsed / 1000) * 100) / 100)
      : 0;
    const payout = multiplier > 0 ? Math.min(CASINO_LIMITS.maxPayout, Math.floor(row.betPoints * multiplier)) : 0;
    const won = await tx.casinoBet.updateMany({
      where: { id: row.id, userId, status: 'ACTIVE' },
      data: {
        status: 'SETTLED',
        payoutPoints: payout,
        multiplier,
        settledAt: new Date(),
        outcome: { ...outcome, cashOutMultiplier: multiplier, settledAtMs: Date.now() }
      }
    });
    if (won.count !== 1) {
      const latest = await tx.casinoBet.findUniqueOrThrow({ where: { id: row.id } });
      const balance = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { casinoBalance: true } });
      return { status: 'settled' as const, balance: balance.casinoBalance, bet: latest.betPoints, payout: latest.payoutPoints, multiplier: latest.multiplier, outcome: latest.outcome };
    }
    const balance = payout > 0
      ? await creditChips(tx, userId, payout, 'WIN', { refId: row.id, note: 'Crash payout' })
      : (await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { casinoBalance: true } })).casinoBalance;
    return {
      status: 'settled' as const,
      balance,
      bet: row.betPoints,
      payout,
      multiplier,
      outcome: { crashPoint: outcome.crashPoint, serverSeed: outcome.serverSeed, serverSeedHash: row.serverSeedHash, clientSeed: row.clientSeed, nonce: row.nonce }
    };
  }, { isolationLevel: 'Serializable' });
}

export async function cashOutCrashRound(userId: string, betId: string) {
  return settleRound(userId, betId, true);
}

export async function readCrashRound(userId: string, betId: string) {
  return settleRound(userId, betId, false);
}

export async function getActiveCrashRound(userId: string) {
  const row = await prisma.casinoBet.findFirst({
    where: { userId, game: 'CRASH', status: 'ACTIVE' },
    orderBy: { createdAt: 'desc' }
  });
  if (!row) return null;
  const outcome = outcomeOf(row.outcome);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { casinoBalance: true } });
  return {
    status: 'active' as const,
    betId: row.id,
    bet: row.betPoints,
    balance: user.casinoBalance,
    startedAt: outcome.startedAtMs,
    serverSeedHash: row.serverSeedHash,
    clientSeed: row.clientSeed,
    nonce: row.nonce
  };
}
