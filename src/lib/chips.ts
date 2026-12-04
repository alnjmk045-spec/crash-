import type { CasinoLedgerReason, Prisma } from '@prisma/client';
import { prisma } from './db';
import { ApiError } from './http';

/**
 * Casino chips: a play-money wallet that is sealed off from points and earnings.
 *
 * WALL RULES (enforced by tests/casino-wall.test.ts):
 *  - Chips are stored in User.casinoBalance and CasinoLedger only.
 *  - Nothing in this file or in the casino code touches pointsBalance, PointsLedger,
 *    EarningsLedger or the redeem/payout code, and none of that code touches chips.
 *  - There is no transfer, conversion or withdrawal path in either direction.
 *  - Chips come only from casino-native grants: start grant, daily bonus, daily refill.
 */

export const CHIPS = {
  START_GRANT: 1_000,
  DAILY_BONUS: 250,
  /** When chips fall under the minimum bet, top up to this amount once per UTC day. */
  REFILL_TO: 500
} as const;

type Tx = Prisma.TransactionClient;

export async function creditChips(
  tx: Tx,
  userId: string,
  amount: number,
  reason: CasinoLedgerReason,
  opts: { refId?: string; note?: string; idempotencyKey?: string } = {}
): Promise<number> {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Chip credit must be a positive integer');
  const u = await tx.user.update({
    where: { id: userId },
    data: { casinoBalance: { increment: amount } },
    select: { casinoBalance: true }
  });
  await tx.casinoLedger.create({
    data: { userId, amount, reason, balanceAfter: u.casinoBalance, refId: opts.refId, note: opts.note, idempotencyKey: opts.idempotencyKey }
  });
  return u.casinoBalance;
}

/** Atomic debit: fails (without going negative) when chips are insufficient. */
export async function debitChips(
  tx: Tx,
  userId: string,
  amount: number,
  reason: CasinoLedgerReason,
  opts: { refId?: string; note?: string } = {}
): Promise<number> {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Chip debit must be a positive integer');
  const res = await tx.user.updateMany({
    where: { id: userId, casinoBalance: { gte: amount } },
    data: { casinoBalance: { decrement: amount } }
  });
  if (res.count !== 1) throw new ApiError(422, 'رصيد النقاط الترفيهية غير كافٍ', 'INSUFFICIENT_CHIPS');
  const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { casinoBalance: true } });
  await tx.casinoLedger.create({
    data: { userId, amount: -amount, reason, balanceAfter: u.casinoBalance, refId: opts.refId, note: opts.note }
  });
  return u.casinoBalance;
}

function isDuplicate(e: unknown) {
  return (e as { code?: string })?.code === 'P2002';
}

/**
 * Makes sure the user has a chip wallet: one-time start grant, plus a free daily
 * refill when they are out of chips. Returns the current chip balance.
 */
export async function ensureChipWallet(userId: string, minBet = 10): Promise<number> {
  // Skip the write (and the duplicate-key error it would raise) once the grant exists.
  const granted = await prisma.casinoLedger.findUnique({
    where: { idempotencyKey: `chips-start:${userId}` },
    select: { id: true }
  });
  if (!granted) try {
    await prisma.$transaction((tx) =>
      creditChips(tx, userId, CHIPS.START_GRANT, 'START_GRANT', {
        note: 'نقاط ترفيهية بداية',
        idempotencyKey: `chips-start:${userId}`
      })
    );
  } catch (e) {
    if (!isDuplicate(e)) throw e;
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { casinoBalance: true } });
  const balance = user?.casinoBalance ?? 0;
  if (balance < minBet) {
    const day = new Date().toISOString().slice(0, 10);
    try {
      return await prisma.$transaction((tx) =>
        creditChips(tx, userId, CHIPS.REFILL_TO - balance, 'REFILL', {
          note: 'تعبئة يومية مجانية',
          idempotencyKey: `chips-refill:${userId}:${day}`
        })
      );
    } catch (e) {
      if (!isDuplicate(e)) throw e;
    }
  }
  return balance;
}

export async function getChipBalance(userId: string): Promise<number> {
  return ensureChipWallet(userId);
}

/** Free daily chip bonus, once per 24h. No multipliers. */
export async function claimDailyChips(userId: string) {
  await ensureChipWallet(userId);
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const recent = await prisma.casinoLedger.findFirst({
    where: { userId, reason: 'DAILY_BONUS', createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' }
  });
  if (recent) {
    return { claimed: false, amount: 0, nextAt: new Date(recent.createdAt.getTime() + 24 * 3600 * 1000) };
  }
  // Bucketed key makes concurrent claims in the same hour collide instead of double-paying.
  const bucket = Math.floor(Date.now() / (24 * 3600 * 1000));
  try {
    await prisma.$transaction((tx) =>
      creditChips(tx, userId, CHIPS.DAILY_BONUS, 'DAILY_BONUS', {
        note: 'مكافأة يومية للكازينو',
        idempotencyKey: `chips-daily:${userId}:${bucket}`
      })
    );
  } catch (e) {
    if (isDuplicate(e)) return { claimed: false, amount: 0, nextAt: new Date(Date.now() + 24 * 3600 * 1000) };
    throw e;
  }
  return { claimed: true, amount: CHIPS.DAILY_BONUS, nextAt: new Date(Date.now() + 24 * 3600 * 1000) };
}


/** Hard caps for admin demo-chip grants (sanity checks, play money only). */
export const ADMIN_CHIP_CAPS = {
  PER_USER_ADD: 100_000,
  ALL_USERS_ADD: 5_000,
  MAX_BALANCE: 1_000_000
} as const;

/**
 * Admin-only demo chip adjustment. Adds chips, or sets the balance to an exact value.
 * Writes only CasinoLedger and User.casinoBalance: never points, earnings or the real wallet.
 */
export async function adminAdjustChips(
  tx: Tx,
  userId: string,
  mode: 'ADD' | 'SET',
  value: number,
  opts: { note: string; refId?: string; idempotencyKey?: string }
): Promise<{ before: number; after: number; delta: number }> {
  if (!Number.isInteger(value) || value < 0) throw new ApiError(422, 'قيمة غير صالحة', 'BAD_AMOUNT');
  const cur = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { casinoBalance: true } });
  const target = mode === 'ADD' ? cur.casinoBalance + value : value;
  if (target > ADMIN_CHIP_CAPS.MAX_BALANCE) throw new ApiError(422, 'الرصيد الناتج يتجاوز الحد الأقصى', 'OVER_MAX_BALANCE');
  const delta = target - cur.casinoBalance;
  if (delta === 0) return { before: cur.casinoBalance, after: cur.casinoBalance, delta: 0 };
  if (delta > 0) {
    await creditChips(tx, userId, delta, 'ADMIN_GRANT', opts);
  } else {
    await debitChips(tx, userId, -delta, 'ADMIN_GRANT', { note: opts.note, refId: opts.refId });
  }
  return { before: cur.casinoBalance, after: target, delta };
}
