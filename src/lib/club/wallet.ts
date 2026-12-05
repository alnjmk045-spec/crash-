import type { ClubTxType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';
import { assertMinorAmount } from './money';

type Tx = Prisma.TransactionClient;

function isDuplicate(e: unknown) {
  return (e as { code?: string })?.code === 'P2002';
}

export async function ensureClubWallet(accountId: string) {
  return prisma.clubWallet.upsert({
    where: { accountId },
    create: { accountId },
    update: {}
  });
}

export async function getClubWallet(accountId: string) {
  return ensureClubWallet(accountId);
}

type CreditOpts = {
  type: ClubTxType;
  refType?: string;
  refId?: string;
  idempotencyKey?: string;
  note?: string;
  status?: 'PENDING' | 'COMPLETED';
};

/**
 * Credit the Club wallet and write exactly one ledger row. If the
 * idempotency key already exists the original transaction is returned and no
 * money moves. Safe to retry.
 */
export async function creditClubWallet(tx: Tx, accountId: string, amount: number, opts: CreditOpts) {
  assertMinorAmount(amount);
  if (opts.idempotencyKey) {
    const existing = await tx.clubTransaction.findUnique({ where: { idempotencyKey: opts.idempotencyKey } });
    if (existing) return existing;
  }
  try {
    const wallet = await tx.clubWallet.update({
      where: { accountId },
      data: { balance: { increment: amount } }
    });
    return await tx.clubTransaction.create({
      data: {
        accountId,
        type: opts.type,
        status: opts.status ?? 'COMPLETED',
        amount,
        balanceAfter: wallet.balance,
        refType: opts.refType,
        refId: opts.refId,
        idempotencyKey: opts.idempotencyKey,
        note: opts.note
      }
    });
  } catch (e) {
    if (isDuplicate(e) && opts.idempotencyKey) {
      const existing = await tx.clubTransaction.findUnique({ where: { idempotencyKey: opts.idempotencyKey } });
      if (existing) return existing;
    }
    throw e;
  }
}

/**
 * Debit the Club wallet atomically. The conditional update means a concurrent
 * double-spend cannot push the balance below zero: one of the two updates
 * matches zero rows and gets INSUFFICIENT_FUNDS.
 */
export async function debitClubWallet(tx: Tx, accountId: string, amount: number, opts: CreditOpts) {
  assertMinorAmount(amount);
  if (opts.idempotencyKey) {
    const existing = await tx.clubTransaction.findUnique({ where: { idempotencyKey: opts.idempotencyKey } });
    if (existing) return existing;
  }
  const res = await tx.clubWallet.updateMany({
    where: { accountId, balance: { gte: amount } },
    data: { balance: { decrement: amount } }
  });
  if (res.count !== 1) {
    throw new ApiError(422, 'الرصيد غير كافٍ / Insufficient Club balance', 'CLUB_INSUFFICIENT_FUNDS');
  }
  const wallet = await tx.clubWallet.findUniqueOrThrow({ where: { accountId } });
  return tx.clubTransaction.create({
    data: {
      accountId,
      type: opts.type,
      status: opts.status ?? 'COMPLETED',
      amount: -amount,
      balanceAfter: wallet.balance,
      refType: opts.refType,
      refId: opts.refId,
      idempotencyKey: opts.idempotencyKey,
      note: opts.note
    }
  });
}

/**
 * Move funds from available balance to locked while a withdrawal is reviewed.
 * Writes a PENDING withdrawal ledger row so the player can see the hold.
 */
export async function lockClubFunds(tx: Tx, accountId: string, amount: number, opts: CreditOpts) {
  assertMinorAmount(amount);
  const res = await tx.clubWallet.updateMany({
    where: { accountId, balance: { gte: amount } },
    data: { balance: { decrement: amount }, locked: { increment: amount } }
  });
  if (res.count !== 1) {
    throw new ApiError(422, 'الرصيد غير كافٍ / Insufficient Club balance', 'CLUB_INSUFFICIENT_FUNDS');
  }
  const wallet = await tx.clubWallet.findUniqueOrThrow({ where: { accountId } });
  return tx.clubTransaction.create({
    data: {
      accountId,
      type: 'WITHDRAWAL',
      status: 'PENDING',
      amount: -amount,
      balanceAfter: wallet.balance,
      refType: opts.refType,
      refId: opts.refId,
      idempotencyKey: opts.idempotencyKey,
      note: opts.note
    }
  });
}

/** Approve a held withdrawal: locked funds leave the wallet permanently. */
export async function settleWithdrawalApproved(tx: Tx, accountId: string, amount: number, txId: string) {
  await tx.clubWallet.update({ where: { accountId }, data: { locked: { decrement: amount } } });
  return tx.clubTransaction.update({ where: { id: txId }, data: { status: 'COMPLETED' } });
}

/** Reject a held withdrawal: locked funds return to available balance. */
export async function settleWithdrawalRejected(tx: Tx, accountId: string, amount: number, txId: string, note: string) {
  const wallet = await tx.clubWallet.update({
    where: { accountId },
    data: { locked: { decrement: amount }, balance: { increment: amount } }
  });
  await tx.clubTransaction.update({ where: { id: txId }, data: { status: 'REVERSED' } });
  return tx.clubTransaction.create({
    data: {
      accountId,
      type: 'REVERSAL',
      status: 'COMPLETED',
      amount,
      balanceAfter: wallet.balance,
      refType: 'withdrawal',
      refId: txId,
      note
    }
  });
}

export async function clubLedger(accountId: string, take = 50) {
  return prisma.clubTransaction.findMany({
    where: { accountId },
    orderBy: { createdAt: 'desc' },
    take: Math.min(Math.max(take, 1), 200)
  });
}
