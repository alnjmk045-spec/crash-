import type { ClubAccount, ClubGameKey, Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';
import { CLUB_MONEY } from './money';
import { clubLiveMode, assertCanPlay } from './compliance';
import { creditClubWallet, debitClubWallet, ensureClubWallet } from './wallet';
import { clubAudit } from './audit';
import { recordTournamentProgress } from './tournaments';
import {
  blackjackAction,
  dealBlackjack,
  floats,
  newClientSeed,
  newServerSeed,
  playOneShot,
  crashPoint,
  sha256,
  type BlackjackState,
  type GameParams,
  type GameResult
} from './games';
import { findClubGame, findClubGameByKey } from './catalog';
import { crashExpired, normalizeCrashPoint, settleCrash } from './crash';

export async function getOrCreateClubSeed(accountId: string) {
  const existing = await prisma.clubSeed.findUnique({ where: { accountId } });
  if (existing) return existing;
  const serverSeed = newServerSeed();
  try {
    return await prisma.clubSeed.create({
      data: {
        accountId,
        serverSeed,
        serverSeedHash: sha256(serverSeed),
        clientSeed: newClientSeed()
      }
    });
  } catch {
    return prisma.clubSeed.findUniqueOrThrow({ where: { accountId } });
  }
}

export async function rotateClubSeed(accountId: string) {
  const current = await getOrCreateClubSeed(accountId);
  const serverSeed = newServerSeed();
  return prisma.clubSeed.update({
    where: { accountId },
    data: {
      previousSeed: current.serverSeed,
      previousHash: current.serverSeedHash,
      serverSeed,
      serverSeedHash: sha256(serverSeed),
      clientSeed: newClientSeed(),
      nonce: 0,
      rotatedAt: new Date()
    }
  });
}

export async function setClubClientSeed(accountId: string, clientSeed: string) {
  const clean = clientSeed.trim().slice(0, 64);
  if (clean.length < 4) throw new ApiError(422, 'البذرة قصيرة جدًا / Client seed too short', 'BAD_SEED');
  return prisma.clubSeed.update({ where: { accountId }, data: { clientSeed: clean } });
}

async function nextNonce(accountId: string) {
  const seed = await prisma.clubSeed.update({
    where: { accountId },
    data: { nonce: { increment: 1 } },
    select: { nonce: true }
  });
  return seed.nonce;
}

async function gameSetting(game: ClubGameKey) {
  const meta = findClubGameByKey(game);
  if (!meta) throw new ApiError(404, 'اللعبة غير موجودة / Game not found', 'GAME_NOT_FOUND');
  const setting = await prisma.clubGameSetting.findUnique({ where: { slug: meta.slug } });
  if (setting && !setting.enabled) throw new ApiError(403, 'اللعبة معطّلة حاليًا / Game disabled', 'GAME_DISABLED');
  return {
    meta,
    minBet: setting?.minBet ?? CLUB_MONEY.MIN_BET,
    maxBet: setting?.maxBet ?? CLUB_MONEY.MAX_BET,
    maxPayout: setting?.maxPayout ?? CLUB_MONEY.MAX_PAYOUT
  };
}

function validateStake(stake: number, minBet: number, maxBet: number) {
  if (!Number.isInteger(stake) || stake < minBet || stake > maxBet) {
    throw new ApiError(
      422,
      `الرهان يجب أن يكون بين ${minBet / 100} و ${maxBet / 100}`,
      'BAD_STAKE',
      { minBet, maxBet }
    );
  }
}

async function assertDailyLoss(accountId: string, limit: number | null) {
  if (!limit) return;
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const agg = await prisma.clubGameRound.aggregate({
    where: { accountId, status: 'SETTLED', createdAt: { gte: since } },
    _sum: { stake: true, payout: true }
  });
  const loss = (agg._sum.stake ?? 0) - (agg._sum.payout ?? 0);
  if (loss >= limit) {
    throw new ApiError(403, 'تجاوزت حد الخسارة اليومي / Daily loss limit reached', 'LOSS_LIMIT', { loss, limit });
  }
}

function capPayout(payout: number, maxPayout: number) {
  return Math.min(Math.max(0, Math.floor(payout)), maxPayout);
}

export type ClubPlayInput = {
  account: ClubAccount;
  game: ClubGameKey;
  stake: number;
  params?: GameParams;
  requestId: string;
  demo?: boolean;
};

export async function playClubRound(input: ClubPlayInput) {
  const { account, game, stake, params = {}, requestId } = input;
  if (!requestId || requestId.length < 8) throw new ApiError(422, 'مطلوب معرف طلب / requestId required', 'BAD_REQUEST_ID');

  const existing = await prisma.clubGameRound.findUnique({ where: { idempotencyKey: requestId } });
  if (existing) {
    if (existing.accountId !== account.id) throw new ApiError(403, 'طلب غير صالح / Invalid request', 'IDEMPOTENCY_MISMATCH');
    return { round: existing, replay: true };
  }

  if (game === 'BLACKJACK') throw new ApiError(422, 'استخدم مسار البلاك جاك / Use the blackjack endpoint', 'USE_BLACKJACK');

  const { minBet, maxBet, maxPayout, meta } = await gameSetting(game);
  validateStake(stake, minBet, maxBet);
  assertCanPlay(account, { live: clubLiveMode() });
  await assertDailyLoss(account.id, account.dailyLossLimit);
  await ensureClubWallet(account.id);

  const seed = await getOrCreateClubSeed(account.id);
  const nonce = await nextNonce(account.id);
  const f = floats(seed.serverSeed, seed.clientSeed, nonce, 64);
  const result = playOneShot(game, f, stake, params);
  const payout = capPayout(result.payout, maxPayout);

  try {
    const round = await prisma.$transaction(async (tx) => {
      await debitClubWallet(tx, account.id, stake, {
        type: 'BET',
        refType: 'club_round',
        refId: requestId,
        idempotencyKey: `bet:${requestId}`,
        note: `${meta.titleEn} stake`
      });
      if (payout > 0) {
        await creditClubWallet(tx, account.id, payout, {
          type: 'WIN',
          refType: 'club_round',
          refId: requestId,
          idempotencyKey: `win:${requestId}`,
          note: `${meta.titleEn} payout`
        });
      }
      await recordTournamentProgress(tx, account.id, {
        game,
        stake,
        payout,
        multiplier: result.multiplier
      });
      return tx.clubGameRound.create({
        data: {
          accountId: account.id,
          game,
          stake,
          payout,
          multiplier: result.multiplier,
          outcome: result.outcome as Prisma.InputJsonValue,
          serverSeedHash: seed.serverSeedHash,
          clientSeed: seed.clientSeed,
          nonce,
          status: 'SETTLED',
          idempotencyKey: requestId,
          settledAt: new Date()
        }
      });
    });
    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: account.id,
      action: 'CLUB_ROUND_SETTLED',
      targetType: 'ClubGameRound',
      targetId: round.id,
      meta: { game, stake, payout, multiplier: result.multiplier, nonce }
    });
    return { round, replay: false };
  } catch (e) {
    if ((e as { code?: string })?.code === 'P2002') {
      const raced = await prisma.clubGameRound.findUnique({ where: { idempotencyKey: requestId } });
      if (raced) return { round: raced, replay: true };
    }
    throw e;
  }
}

// ------------------------------------------------------------ BLACKJACK
export async function dealClubBlackjack(input: { account: ClubAccount; stake: number; requestId: string }) {
  const { account, stake, requestId } = input;
  const existing = await prisma.clubGameRound.findUnique({ where: { idempotencyKey: requestId } });
  if (existing) return { round: existing, replay: true };

  const { minBet, maxBet, maxPayout } = await gameSetting('BLACKJACK');
  validateStake(stake, minBet, maxBet);
  assertCanPlay(account, { live: clubLiveMode() });
  await assertDailyLoss(account.id, account.dailyLossLimit);
  await ensureClubWallet(account.id);

  const seed = await getOrCreateClubSeed(account.id);
  const nonce = await nextNonce(account.id);
  const f = floats(seed.serverSeed, seed.clientSeed, nonce, 400);
  const { state, result } = dealBlackjack(f, stake);
  const payout = result ? capPayout(result.payout, maxPayout) : 0;

  const round = await prisma.$transaction(async (tx) => {
    await debitClubWallet(tx, account.id, stake, {
      type: 'BET',
      refType: 'club_round',
      refId: requestId,
      idempotencyKey: `bet:${requestId}`,
      note: 'Blackjack stake'
    });
    if (result && payout > 0) {
      await creditClubWallet(tx, account.id, payout, {
        type: 'WIN',
        refType: 'club_round',
        refId: requestId,
        idempotencyKey: `win:${requestId}`,
        note: 'Blackjack payout'
      });
    }
    return tx.clubGameRound.create({
      data: {
        accountId: account.id,
        game: 'BLACKJACK',
        stake,
        payout,
        multiplier: result?.multiplier ?? 0,
        outcome: (result ? { state, result: result.outcome } : { state, result: null }) as Prisma.InputJsonValue,
        serverSeedHash: seed.serverSeedHash,
        clientSeed: seed.clientSeed,
        nonce,
        status: result ? 'SETTLED' : 'PENDING',
        idempotencyKey: requestId,
        settledAt: result ? new Date() : null
      }
    });
  });

  return { round, replay: false };
}

export async function actClubBlackjack(input: {
  account: ClubAccount;
  roundId: string;
  action: 'hit' | 'stand' | 'double';
}) {
  const round = await prisma.clubGameRound.findUnique({ where: { id: input.roundId } });
  if (!round || round.accountId !== input.account.id || round.game !== 'BLACKJACK') {
    throw new ApiError(404, 'الجولة غير موجودة / Round not found', 'ROUND_NOT_FOUND');
  }
  if (round.status !== 'PENDING') return { round, replay: true };

  const stored = round.outcome as unknown as { state: BlackjackState; result: unknown };
  const state = stored.state;
  if (!state || state.done) throw new ApiError(422, 'الجولة منتهية / Round already settled', 'ROUND_DONE');

  const { maxPayout } = await gameSetting('BLACKJACK');
  const { state: nextState, result } = blackjackAction(state, input.action);
  const extraStake = input.action === 'double' ? state.stake : 0;
  const payout = result ? capPayout(result.payout, maxPayout) : 0;

  const updated = await prisma.$transaction(async (tx) => {
    if (extraStake > 0) {
      await debitClubWallet(tx, input.account.id, extraStake, {
        type: 'BET',
        refType: 'club_round',
        refId: round.id,
        idempotencyKey: `double:${round.id}`,
        note: 'Blackjack double'
      });
    }
    if (result && payout > 0) {
      await creditClubWallet(tx, input.account.id, payout, {
        type: 'WIN',
        refType: 'club_round',
        refId: round.id,
        idempotencyKey: `win:${round.id}`,
        note: 'Blackjack payout'
      });
    }
    return tx.clubGameRound.update({
      where: { id: round.id },
      data: {
        stake: { increment: extraStake },
        payout,
        multiplier: result?.multiplier ?? 0,
        outcome: (result ? { state: nextState, result: result.outcome } : { state: nextState, result: null }) as Prisma.InputJsonValue,
        status: result ? 'SETTLED' : 'PENDING',
        settledAt: result ? new Date() : null
      }
    });
  });

  await clubAudit(prisma, {
    actorType: 'ACCOUNT',
    actorId: input.account.id,
    action: 'CLUB_BLACKJACK_ACTION',
    targetType: 'ClubGameRound',
    targetId: round.id,
    meta: { action: input.action, payout, settled: Boolean(result) }
  });
  return { round: updated, replay: false };
}


// ------------------------------------------------------------ CRASH
/**
 * Crash is the club's only round that lives across two requests: the start
 * debits the stake and stores the crash point without telling anybody, and the
 * press prices itself against the clock. The crash point never leaves the
 * server until the round is over, because a browser that knows it would cash
 * out one tick under it every single time.
 */
type CrashStored = { crashPoint: number; startedAt: string; result?: unknown };

/** What the client is allowed to see about a crash round. */
export function crashPublicRound(round: {
  id: string;
  stake: number;
  status: string;
  payout: number;
  multiplier: number;
  createdAt: Date;
  outcome: unknown;
}) {
  const stored = (round.outcome ?? {}) as Partial<CrashStored>;
  const over = round.status !== 'PENDING';
  return {
    id: round.id,
    stake: round.stake,
    status: round.status,
    payout: round.payout,
    multiplier: round.multiplier,
    startedAt: stored.startedAt ?? round.createdAt.toISOString(),
    // Only once the round is over. Before that it is the answer to the game.
    crashPoint: over && typeof stored.crashPoint === 'number' ? stored.crashPoint : null
  };
}

export async function startClubCrash(input: { account: ClubAccount; stake: number; requestId: string }) {
  const { account, stake, requestId } = input;
  if (!requestId || requestId.length < 8) throw new ApiError(422, 'مطلوب معرف طلب / requestId required', 'BAD_REQUEST_ID');

  const existing = await prisma.clubGameRound.findUnique({ where: { idempotencyKey: requestId } });
  if (existing) {
    if (existing.accountId !== account.id) throw new ApiError(403, 'طلب غير صالح / Invalid request', 'IDEMPOTENCY_MISMATCH');
    return { round: crashPublicRound(existing), replay: true };
  }

  // A closed tab must not leave a stake held: settle anything of theirs that is
  // certainly over before a new round starts.
  await settleExpiredCrashRounds(account.id);

  const { minBet, maxBet } = await gameSetting('CRASH');
  validateStake(stake, minBet, maxBet);
  assertCanPlay(account, { live: clubLiveMode() });
  await assertDailyLoss(account.id, account.dailyLossLimit);
  await ensureClubWallet(account.id);

  const seed = await getOrCreateClubSeed(account.id);
  const nonce = await nextNonce(account.id);
  const f = floats(seed.serverSeed, seed.clientSeed, nonce, 8);
  const crash = normalizeCrashPoint(crashPoint(f[0]));
  const startedAt = new Date();

  const round = await prisma.$transaction(async (tx) => {
    await debitClubWallet(tx, account.id, stake, {
      type: 'BET',
      refType: 'club_round',
      refId: requestId,
      idempotencyKey: `bet:${requestId}`,
      note: 'Crash stake'
    });
    return tx.clubGameRound.create({
      data: {
        accountId: account.id,
        game: 'CRASH',
        stake,
        payout: 0,
        multiplier: 0,
        outcome: { crashPoint: crash, startedAt: startedAt.toISOString() } as Prisma.InputJsonValue,
        serverSeedHash: seed.serverSeedHash,
        clientSeed: seed.clientSeed,
        nonce,
        status: 'PENDING',
        idempotencyKey: requestId,
        settledAt: null
      }
    });
  });

  await clubAudit(prisma, {
    actorType: 'ACCOUNT',
    actorId: account.id,
    action: 'CLUB_CRASH_STARTED',
    targetType: 'ClubGameRound',
    targetId: round.id,
    meta: { stake, nonce }
  });

  return { round: crashPublicRound(round), replay: false };
}

export async function cashOutClubCrash(input: { account: ClubAccount; roundId: string }) {
  const round = await prisma.clubGameRound.findUnique({ where: { id: input.roundId } });
  if (!round || round.accountId !== input.account.id || round.game !== 'CRASH') {
    throw new ApiError(404, 'الجولة غير موجودة / Round not found', 'ROUND_NOT_FOUND');
  }
  if (round.status !== 'PENDING') return { round: crashPublicRound(round), replay: true };

  const stored = round.outcome as unknown as CrashStored;
  const startedAtMs = new Date(stored.startedAt).getTime();
  const elapsed = Date.now() - startedAtMs;
  const { maxPayout } = await gameSetting('CRASH');
  const settled = settleCrash(stored.crashPoint, elapsed, round.stake);
  const payout = capPayout(settled.payout, maxPayout);

  // Only the request that wins this conditional update may credit the wallet,
  // so two presses in the same millisecond pay once.
  const claimed = await prisma.$transaction(async (tx) => {
    const won = await tx.clubGameRound.updateMany({
      where: { id: round.id, status: 'PENDING' },
      data: {
        payout,
        multiplier: settled.multiplier,
        status: 'SETTLED',
        settledAt: new Date(),
        outcome: { ...stored, result: settled } as Prisma.InputJsonValue
      }
    });
    if (won.count === 0) return 0;
    if (payout > 0) {
      await creditClubWallet(tx, input.account.id, payout, {
        type: 'WIN',
        refType: 'club_round',
        refId: round.id,
        idempotencyKey: `win:${round.id}`,
        note: 'Crash payout'
      });
    }
    return won.count;
  });

  const fresh = await prisma.clubGameRound.findUniqueOrThrow({ where: { id: round.id } });
  if (claimed === 0) return { round: crashPublicRound(fresh), replay: true };

  await clubAudit(prisma, {
    actorType: 'ACCOUNT',
    actorId: input.account.id,
    action: 'CLUB_CRASH_CASHOUT',
    targetType: 'ClubGameRound',
    targetId: round.id,
    meta: {
      won: settled.won,
      multiplier: settled.multiplier,
      payout,
      elapsedMs: settled.elapsedMs,
      crashPoint: settled.crashPoint
    }
  });

  return { round: crashPublicRound(fresh), replay: false };
}

/**
 * Settles crash rounds whose rise is certainly over, at zero. There is no cron
 * on this plan, so it runs lazily on any request the account makes: a new
 * round, a press, or the call that loads their rounds. The stake was already
 * debited at the start, so this is what stops an abandoned round from holding
 * it forever.
 */
export async function settleExpiredCrashRounds(accountId: string) {
  const open = await prisma.clubGameRound.findMany({
    where: { accountId, game: 'CRASH', status: 'PENDING' },
    take: 50
  });
  if (open.length === 0) return 0;

  const now = Date.now();
  let settled = 0;
  for (const round of open) {
    const stored = round.outcome as unknown as Partial<CrashStored>;
    if (typeof stored?.crashPoint !== 'number') continue;
    const startedAtMs = new Date(stored.startedAt ?? round.createdAt).getTime();
    if (!crashExpired(stored.crashPoint, startedAtMs, now)) continue;
    const elapsedMs = now - startedAtMs;
    const claimed = await prisma.clubGameRound.updateMany({
      where: { id: round.id, status: 'PENDING' },
      data: {
        payout: 0,
        multiplier: 0,
        status: 'SETTLED',
        settledAt: new Date(),
        outcome: {
          ...stored,
          result: { won: false, multiplier: 0, payout: 0, crashPoint: stored.crashPoint, elapsedMs, settledBy: 'expiry' }
        } as Prisma.InputJsonValue
      }
    });
    if (claimed.count === 0) continue;
    settled += 1;
    // Round id and elapsed time, so a complaint can be answered with whether
    // the player was abandoned or actually crashed.
    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: accountId,
      action: 'CLUB_CRASH_EXPIRED',
      targetType: 'ClubGameRound',
      targetId: round.id,
      meta: { elapsedMs, crashPoint: stored.crashPoint }
    });
  }
  return settled;
}



/** One crash round, sanitised, for the client that is watching it. */
export async function getClubCrashRound(accountId: string, roundId: string) {
  await settleExpiredCrashRounds(accountId);
  const round = await prisma.clubGameRound.findUnique({ where: { id: roundId } });
  if (!round || round.accountId !== accountId || round.game !== 'CRASH') {
    throw new ApiError(404, 'الجولة غير موجودة / Round not found', 'ROUND_NOT_FOUND');
  }
  return crashPublicRound(round);
}

/** A round as a list may show it: no stored outcome, and no crash point until the round is over. */
export function clubPublicRound(round: {
  id: string;
  game: ClubGameKey;
  stake: number;
  payout: number;
  multiplier: number;
  status: string;
  createdAt: Date;
  settledAt: Date | null;
  outcome: unknown;
}) {
  const stored = (round.outcome ?? {}) as Partial<CrashStored>;
  return {
    id: round.id,
    game: round.game,
    stake: round.stake,
    payout: round.payout,
    multiplier: round.multiplier,
    status: round.status,
    createdAt: round.createdAt,
    settledAt: round.settledAt,
    crashPoint: round.status !== 'PENDING' && typeof stored.crashPoint === 'number' ? stored.crashPoint : null
  };
}

export async function clubRecentRounds(accountId: string, take = 20) {
  // Loading the round list is a request the account makes; it is also the
  // natural place to clear an abandoned crash round.
  await settleExpiredCrashRounds(accountId);
  return prisma.clubGameRound.findMany({
    where: { accountId },
    orderBy: { createdAt: 'desc' },
    take: Math.min(Math.max(take, 1), 100)
  });
}

export function clubGameMeta(game: ClubGameKey) {
  return findClubGameByKey(game);
}

export function clubGameMetaBySlug(slug: string) {
  return findClubGame(slug);
}
