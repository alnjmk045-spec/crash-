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
  combinations,
  crashPoint,
  sha256,
  type BlackjackState,
  type GameParams,
  type GameResult
} from './games';
import { findClubGame, findClubGameByKey } from './catalog';
import { crashExpired, normalizeCrashPoint, settleCrash } from './crash';
import { MINES_CELLS, MINES_IDLE_MS, MINES_MAX, minesMultiplier, placeMines } from './mines';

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

// ------------------------------------------------------ MINES (incremental)
/**
 * Mines is the one club game that is not a single press.
 *
 * The board opens with a stake held and a set of mines placed from the seed.
 * Every tap reveals one cell: a safe cell raises the multiplier on the cells
 * still in play, a mine ends the round at zero, and the player can take the
 * current value at any moment. So the round has a life of its own between the
 * first tap and the last, which is why it lives as a PENDING row in the same
 * ClubGameRound table crash uses: one place a live round can be found, and one
 * sweep that closes an abandoned one instead of holding the stake forever.
 */

export { MINES_CELLS, MINES_MAX, MINES_IDLE_MS, minesMultiplier } from './mines';

/** What a mines round keeps in `outcome`: the board, and where it has got to. */
export type MinesStored = {
  mines: number;
  minePositions: number[];
  revealed: number[];
  startedAt: string;
  lastActionAt: string;
  result?: unknown;
};

/** What the client may know about a mines round. The board is only readable once it is over. */
export function minesPublicRound(round: {
  id: string;
  stake: number;
  status: string;
  payout: number;
  multiplier: number;
  createdAt: Date;
  outcome: unknown;
}) {
  const stored = (round.outcome ?? {}) as Partial<MinesStored>;
  const revealed = Array.isArray(stored.revealed) ? stored.revealed : [];
  const mines = typeof stored.mines === 'number' ? stored.mines : 3;
  const over = round.status !== 'PENDING';
  const result = (stored.result ?? null) as { hitMine?: boolean; cleared?: boolean; cashedOut?: boolean } | null;
  const multiplier = over ? round.multiplier : minesMultiplier(mines, revealed.length);
  return {
    id: round.id,
    stake: round.stake,
    status: round.status,
    mines,
    revealed,
    multiplier,
    payout: round.payout,
    startedAt: stored.startedAt ?? round.createdAt.toISOString(),
    minePositions: over && Array.isArray(stored.minePositions) ? stored.minePositions : null,
    hitMine: over ? Boolean(result?.hitMine) : false,
    cleared: over ? Boolean(result?.cleared) : false,
    cashedOut: over ? Boolean(result?.cashedOut) : false,
    safeLeft: Math.max(0, MINES_CELLS - mines - revealed.length)
  };
}

export type MinesPublicRound = ReturnType<typeof minesPublicRound>;

type LockedRound = {
  id: string;
  accountId: string;
  game: string;
  stake: number;
  status: string;
  outcome: unknown;
};

/**
 * Closes open mines boards at the value of the cells already revealed.
 *
 * Two callers, one rule: a new board closes the previous one (the player has
 * moved on), and a board untouched for MINES_IDLE_MS is closed by the sweep
 * that runs whenever the account next touches the club. Either way the player
 * is paid what the board was worth, never the stake alone — an abandoned board
 * is not a lost round.
 */
export async function closeMinesRounds(accountId: string, opts: { idledOnly?: boolean } = {}) {
  const open = await prisma.clubGameRound.findMany({
    where: { accountId, game: 'MINES', status: 'PENDING' },
    take: 20
  });
  if (open.length === 0) return 0;

  const { maxPayout } = await gameSetting('MINES');
  const now = Date.now();
  let closed = 0;
  for (const round of open) {
    const stored = round.outcome as unknown as Partial<MinesStored>;
    const revealed = Array.isArray(stored?.revealed) ? stored!.revealed : [];
    const mines = typeof stored?.mines === 'number' ? stored!.mines : 3;
    const lastAction = new Date(stored?.lastActionAt ?? round.createdAt).getTime();
    if (opts.idledOnly && now - lastAction < MINES_IDLE_MS) continue;

    const multiplier = minesMultiplier(mines, revealed.length);
    const payout = capPayout(Math.floor(round.stake * multiplier), maxPayout);
    const done = await prisma.$transaction(async (tx) => {
      const claimed = await tx.clubGameRound.updateMany({
        where: { id: round.id, status: 'PENDING' },
        data: {
          payout,
          multiplier,
          status: 'SETTLED',
          settledAt: new Date(),
          outcome: {
            ...(stored as object),
            result: { hitMine: false, cashedOut: true, closedBy: opts.idledOnly ? 'idle' : 'new-round', multiplier, payout }
          } as Prisma.InputJsonValue
        }
      });
      if (claimed.count === 0) return false;
      if (payout > 0) {
        await creditClubWallet(tx, accountId, payout, {
          type: 'WIN',
          refType: 'club_round',
          refId: round.id,
          idempotencyKey: `win:${round.id}`,
          note: 'Mines closed payout'
        });
      }
      await recordTournamentProgress(tx, accountId, { game: 'MINES', stake: round.stake, payout, multiplier });
      return true;
    });
    if (!done) continue;
    closed += 1;
    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: accountId,
      action: 'CLUB_MINES_CLOSED',
      targetType: 'ClubGameRound',
      targetId: round.id,
      meta: { reason: opts.idledOnly ? 'idle' : 'new-round', revealed: revealed.length, multiplier, payout }
    });
  }
  return closed;
}

export async function startClubMines(input: {
  account: ClubAccount;
  stake: number;
  mines: number;
  requestId: string;
}) {
  const { account, stake, requestId } = input;
  const mines = Math.min(MINES_MAX, Math.max(1, Math.floor(Number(input.mines) || 3)));
  if (!requestId || requestId.length < 8) throw new ApiError(422, 'مطلوب معرف طلب / requestId required', 'BAD_REQUEST_ID');

  const existing = await prisma.clubGameRound.findUnique({ where: { idempotencyKey: requestId } });
  if (existing) {
    if (existing.accountId !== account.id) throw new ApiError(403, 'طلب غير صالح / Invalid request', 'IDEMPOTENCY_MISMATCH');
    return { round: minesPublicRound(existing), replay: true };
  }

  // One board at a time, and the previous one is paid what it was worth.
  await closeMinesRounds(account.id);

  const { minBet, maxBet } = await gameSetting('MINES');
  validateStake(stake, minBet, maxBet);
  assertCanPlay(account, { live: clubLiveMode() });
  await assertDailyLoss(account.id, account.dailyLossLimit);
  await ensureClubWallet(account.id);

  const seed = await getOrCreateClubSeed(account.id);
  const nonce = await nextNonce(account.id);
  const f = floats(seed.serverSeed, seed.clientSeed, nonce, 64);

  // The same shuffle the demo board uses, so a board placed here is placed the
  // way the published engine places it. Reveals need no further randomness: the
  // mines are fixed the moment the board opens.
  const minePositions = placeMines(f, mines);
  const now = new Date();

  const round = await prisma.$transaction(async (tx) => {
    await debitClubWallet(tx, account.id, stake, {
      type: 'BET',
      refType: 'club_round',
      refId: requestId,
      idempotencyKey: `bet:${requestId}`,
      note: 'Mines stake'
    });
    return tx.clubGameRound.create({
      data: {
        accountId: account.id,
        game: 'MINES',
        stake,
        payout: 0,
        multiplier: 1,
        outcome: {
          mines,
          minePositions,
          revealed: [],
          startedAt: now.toISOString(),
          lastActionAt: now.toISOString()
        } as Prisma.InputJsonValue,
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
    action: 'CLUB_MINES_STARTED',
    targetType: 'ClubGameRound',
    targetId: round.id,
    meta: { stake, mines, nonce }
  });

  return { round: minesPublicRound(round), replay: false };
}

export async function revealClubMinesCell(input: { account: ClubAccount; roundId: string; cell: number }) {
  const cell = Math.floor(Number(input.cell));
  if (!(cell >= 0 && cell < MINES_CELLS)) throw new ApiError(422, 'خلية غير صالحة / Invalid cell', 'BAD_CELL');
  const { maxPayout } = await gameSetting('MINES');

  const step = await prisma.$transaction(async (tx) => {
    // Lock the row: two taps arriving together must not both append a cell, and
    // the second must not be paid a multiplier the first already moved.
    const rows = await tx.$queryRaw<LockedRound[]>`
      SELECT "id", "accountId", "game"::text AS "game", "stake", "status", "outcome"
      FROM "ClubGameRound" WHERE "id" = ${input.roundId} FOR UPDATE`;
    const locked = rows[0];
    if (!locked || locked.accountId !== input.account.id || locked.game !== 'MINES') {
      throw new ApiError(404, 'الجولة غير موجودة / Round not found', 'ROUND_NOT_FOUND');
    }
    const stored = (locked.outcome ?? {}) as MinesStored;
    const revealed = Array.isArray(stored.revealed) ? stored.revealed : [];
    if (locked.status !== 'PENDING') return { done: true as const, hitMine: false };
    // A repeat tap on a cell already open changes nothing.
    if (revealed.includes(cell)) return { done: false as const, hitMine: false };

    const nowIso = new Date().toISOString();
    if (stored.minePositions.includes(cell)) {
      await tx.clubGameRound.update({
        where: { id: locked.id },
        data: {
          payout: 0,
          multiplier: 0,
          status: 'SETTLED',
          settledAt: new Date(),
          outcome: {
            ...stored,
            revealed: [...revealed, cell],
            lastActionAt: nowIso,
            result: { hitMine: true, cell, multiplier: 0, payout: 0 }
          } as Prisma.InputJsonValue
        }
      });
      await recordTournamentProgress(tx, input.account.id, {
        game: 'MINES',
        stake: locked.stake,
        payout: 0,
        multiplier: 0
      });
      return { done: true as const, hitMine: true };
    }

    const next = [...revealed, cell];
    const safe = MINES_CELLS - stored.mines;
    const multiplier = minesMultiplier(stored.mines, next.length);
    const cleared = next.length >= safe;
    const payout = cleared ? capPayout(Math.floor(locked.stake * multiplier), maxPayout) : 0;

    await tx.clubGameRound.update({
      where: { id: locked.id },
      data: cleared
        ? {
            payout,
            multiplier,
            status: 'SETTLED',
            settledAt: new Date(),
            outcome: {
              ...stored,
              revealed: next,
              lastActionAt: nowIso,
              result: { hitMine: false, cleared: true, multiplier, payout }
            } as Prisma.InputJsonValue
          }
        : {
            multiplier,
            outcome: { ...stored, revealed: next, lastActionAt: nowIso } as Prisma.InputJsonValue
          }
    });

    if (cleared) {
      if (payout > 0) {
        await creditClubWallet(tx, input.account.id, payout, {
          type: 'WIN',
          refType: 'club_round',
          refId: locked.id,
          idempotencyKey: `win:${locked.id}`,
          note: 'Mines cleared payout'
        });
      }
      await recordTournamentProgress(tx, input.account.id, {
        game: 'MINES',
        stake: locked.stake,
        payout,
        multiplier
      });
    }
    return { done: cleared, hitMine: false };
  });

  const fresh = await prisma.clubGameRound.findUniqueOrThrow({ where: { id: input.roundId } });
  if (step.hitMine || step.done) {
    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: input.account.id,
      action: step.hitMine ? 'CLUB_MINES_HIT' : 'CLUB_MINES_CLEARED',
      targetType: 'ClubGameRound',
      targetId: fresh.id,
      meta: { cell, multiplier: fresh.multiplier, payout: fresh.payout }
    });
  }
  return { round: minesPublicRound(fresh), hitMine: step.hitMine };
}

export async function cashOutClubMines(input: { account: ClubAccount; roundId: string }) {
  const { maxPayout } = await gameSetting('MINES');

  const outcome = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<LockedRound[]>`
      SELECT "id", "accountId", "game"::text AS "game", "stake", "status", "outcome"
      FROM "ClubGameRound" WHERE "id" = ${input.roundId} FOR UPDATE`;
    const locked = rows[0];
    if (!locked || locked.accountId !== input.account.id || locked.game !== 'MINES') {
      throw new ApiError(404, 'الجولة غير موجودة / Round not found', 'ROUND_NOT_FOUND');
    }
    if (locked.status !== 'PENDING') return { settled: false as const, multiplier: 0 };
    const stored = (locked.outcome ?? {}) as MinesStored;
    const revealed = Array.isArray(stored.revealed) ? stored.revealed : [];
    const multiplier = minesMultiplier(stored.mines, revealed.length);
    const payout = capPayout(Math.floor(locked.stake * multiplier), maxPayout);
    await tx.clubGameRound.update({
      where: { id: locked.id },
      data: {
        payout,
        multiplier,
        status: 'SETTLED',
        settledAt: new Date(),
        outcome: {
          ...stored,
          lastActionAt: new Date().toISOString(),
          result: { hitMine: false, cashedOut: true, multiplier, payout }
        } as Prisma.InputJsonValue
      }
    });
    if (payout > 0) {
      await creditClubWallet(tx, input.account.id, payout, {
        type: 'WIN',
        refType: 'club_round',
        refId: locked.id,
        idempotencyKey: `win:${locked.id}`,
        note: 'Mines cash-out'
      });
    }
    await recordTournamentProgress(tx, input.account.id, {
      game: 'MINES',
      stake: locked.stake,
      payout,
      multiplier
    });
    return { settled: true as const, multiplier };
  });

  const fresh = await prisma.clubGameRound.findUniqueOrThrow({ where: { id: input.roundId } });
  if (outcome.settled) {
    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: input.account.id,
      action: 'CLUB_MINES_CASHOUT',
      targetType: 'ClubGameRound',
      targetId: fresh.id,
      meta: { multiplier: fresh.multiplier, payout: fresh.payout }
    });
  }
  return { round: minesPublicRound(fresh), replay: !outcome.settled };
}

/** One mines board, with the idle sweep run first so a stale one is already closed. */
export async function getClubMinesRound(accountId: string, roundId: string) {
  await closeMinesRounds(accountId, { idledOnly: true });
  const round = await prisma.clubGameRound.findUnique({ where: { id: roundId } });
  if (!round || round.accountId !== accountId || round.game !== 'MINES') {
    throw new ApiError(404, 'الجولة غير موجودة / Round not found', 'ROUND_NOT_FOUND');
  }
  return minesPublicRound(round);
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
