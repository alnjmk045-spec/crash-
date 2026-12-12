import { prisma } from './db';
import { ApiError } from './http';
import type { Prisma } from '@prisma/client';

/**
 * FORTRESS WALLET — four independent ledgers.
 *
 *   PLAY   -> User.pointsBalance + PointsLedger   (skill points, never money)
 *   DEMO   -> WalletAccount(kind=DEMO)            (free practice credits)
 *   REWARD -> WalletAccount(kind=REWARD)          (earned reward points)
 *   CASH   -> WalletAccount(kind=CASH)            (real money, disabled pre-license)
 *   OFFER  -> WalletAccount(kind=OFFER)           (offerwall credits: spend only)
 *
 * Rules that must never be broken:
 *   1. Ledgers are separate. A balance is only ever read from its own ledger.
 *   2. Every mutation writes an append-only entry with balanceAfter, so the
 *      ledger can be replayed and audited.
 *   3. CASH cannot be created, transferred or withdrawn by players. Only an
 *      admin action (with live mode and KYC in place) may touch it.
 *   4. Nothing here is reachable from the client without a server session.
 */

export type LedgerKind = 'PLAY' | 'DEMO' | 'REWARD' | 'CASH' | 'OFFER';
export const LEDGER_KINDS: LedgerKind[] = ['PLAY', 'DEMO', 'REWARD', 'CASH', 'OFFER'];
export const ACCOUNT_KINDS = ['DEMO', 'REWARD', 'CASH', 'OFFER'] as const;

export type WalletBalances = Record<LedgerKind, number>;

export const DAILY_DEMO_GRANT = 1_000;
export const MAX_DEMO_BALANCE = 50_000;

/** Creates the three wallet accounts for a user if they do not exist yet. */
export async function ensureAccounts(userId: string) {
  await prisma.$transaction(
    ACCOUNT_KINDS.map((kind) =>
      prisma.walletAccount.upsert({
        where: { userId_kind: { userId, kind } },
        create: { userId, kind, balance: 0 },
        update: {}
      })
    )
  );
}

export async function getBalances(userId: string): Promise<WalletBalances> {
  const [user, accounts] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } }),
    prisma.walletAccount.findMany({ where: { userId }, select: { kind: true, balance: true } })
  ]);
  if (!user) throw new ApiError(404, 'المستخدم غير موجود', 'USER_NOT_FOUND');
  const map: WalletBalances = { PLAY: user.pointsBalance, DEMO: 0, REWARD: 0, CASH: 0, OFFER: 0 };
  for (const a of accounts) map[a.kind] = a.balance;
  return map;
}

export type EntryInput = {
  userId: string;
  kind: LedgerKind;
  delta: number;
  reason: string;
  refType?: string;
  refId?: string;
  note?: string;
  /** When set, the mutation is skipped if this ref already exists. */
  idempotencyKey?: string;
  /** Reject the mutation if it would push the balance below zero. */
  allowNegative?: boolean;
};

export type EntryResult = {
  kind: LedgerKind;
  balance: number;
  applied: boolean;
  entryId?: string;
};

/**
 * The entry a key already wrote, if any. Two lookups on purpose: the column is
 * the constraint, and the refId check still finds rows written before the
 * column existed (daily-demo grants kept their key in refId).
 */
async function findByKey(
  db: Prisma.TransactionClient | typeof prisma,
  userId: string,
  key: string,
  refType?: string
) {
  const byColumn = await db.walletEntry.findUnique({
    where: { idempotencyKey: key },
    select: { id: true, balanceAfter: true, account: { select: { userId: true } } }
  });
  if (byColumn && byColumn.account.userId === userId) return byColumn;
  const byRef = await db.walletEntry.findFirst({
    where: { account: { userId }, refId: key, ...(refType ? { refType } : {}) },
    select: { id: true, balanceAfter: true }
  });
  return byRef;
}

/** Applies one signed entry to a single ledger, atomically and idempotently. */
export async function applyEntry(input: EntryInput): Promise<EntryResult> {
  const { userId, kind, delta, reason, refType, refId, note, idempotencyKey } = input;
  if (!Number.isInteger(delta) || delta === 0) {
    throw new ApiError(422, 'قيمة الحركة غير صالحة', 'BAD_DELTA');
  }
  if (kind === 'CASH') {
    throw new ApiError(403, 'المحفظة النقدية غير متاحة قبل تفعيل وضع التشغيل الحقيقي و KYC', 'CASH_LOCKED');
  }

  try {
    return await prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await findByKey(tx, userId, idempotencyKey, refType);
        if (existing) return { kind, balance: existing.balanceAfter, applied: false, entryId: existing.id };
      }

      if (kind === 'PLAY') {
        const user = await tx.user.update({
          where: { id: userId },
          data: { pointsBalance: { increment: delta } },
          select: { pointsBalance: true }
        });
        if (user.pointsBalance < 0 && !input.allowNegative) {
          throw new ApiError(422, 'رصيد النقاط غير كافٍ', 'INSUFFICIENT_POINTS');
        }
        const entry = await tx.pointsLedger.create({
          data: {
            userId,
            amount: delta,
            reason: 'ADMIN_ADJUSTMENT',
            refType: refType ?? 'wallet',
            refId: refId ?? idempotencyKey ?? null,
            note: note ?? reason,
            balanceAfter: user.pointsBalance
          },
          select: { id: true }
        });
        return { kind, balance: user.pointsBalance, applied: true, entryId: entry.id };
      }

      const account = await tx.walletAccount.upsert({
        where: { userId_kind: { userId, kind } },
        create: { userId, kind, balance: 0 },
        update: {}
      });
      const next = account.balance + delta;
      if (next < 0 && !input.allowNegative) {
        throw new ApiError(422, 'الرصيد غير كافٍ في هذه المحفظة', 'INSUFFICIENT_FUNDS');
      }
      const updated = await tx.walletAccount.update({
        where: { id: account.id },
        data: { balance: next },
        select: { balance: true }
      });
      const entry = await tx.walletEntry.create({
        data: {
          accountId: account.id,
          kind,
          delta,
          balanceAfter: updated.balance,
          reason,
          refType: refType ?? null,
          refId: refId ?? null,
          idempotencyKey: idempotencyKey ?? null,
          note: note ?? null
        },
        select: { id: true }
      });
      return { kind, balance: updated.balance, applied: true, entryId: entry.id };
    });
  } catch (e) {
    // A concurrent request won the race on the same key: the unique index
    // refused our insert, so nothing was written twice. Report the stored entry.
    if (idempotencyKey && isUniqueViolation(e)) {
      const existing = await findByKey(prisma, userId, idempotencyKey, refType);
      if (existing) return { kind, balance: existing.balanceAfter, applied: false, entryId: existing.id };
    }
    throw e;
  }
}

function isUniqueViolation(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === 'P2002';
}

export type TransferInput = {
  userId: string;
  from: LedgerKind;
  to: LedgerKind;
  amount: number;
  note?: string;
  idempotencyKey?: string;
  /** Reserved for audited internal use; the public API never sets it. */
  adminOverride?: boolean;
};

/**
 * Moves value between two non-cash ledgers. Both legs are written in one
 * transaction; if either fails the whole transfer is rolled back, so a balance
 * can never exist in two ledgers at once.
 */
export async function transfer(input: TransferInput) {
  // Player-initiated transfers are switched off: free demo/reward balances must
  // never flow into the redeemable points balance (or any other ledger).
  if (!input.adminOverride) {
    throw new ApiError(403, 'التحويل بين المحافظ معطّل', 'TRANSFERS_DISABLED');
  }
  const { userId, from, to, amount, note, idempotencyKey } = input;
  if (from === to) throw new ApiError(422, 'لا يمكن التحويل لنفس المحفظة', 'SAME_WALLET');
  if (from === 'CASH' || to === 'CASH') {
    throw new ApiError(403, 'التحويل من/إلى المحفظة النقدية معطّل', 'CASH_LOCKED');
  }
  // Offerwall credits are spendable inside the platform and nothing else: they
  // never move into the points balance or any other ledger.
  if (from === 'OFFER' || to === 'OFFER') {
    throw new ApiError(403, 'رصيد العروض لا يُحوَّل ولا يُسحب', 'OFFER_LOCKED');
  }
  // Reward balance (wheel prizes) is spend-only on cosmetics. It never moves
  // into the redeemable points balance, not even by an admin transfer: a
  // random prize must not become a cash path.
  if (from === 'REWARD' || to === 'REWARD') {
    throw new ApiError(403, 'رصيد المكافآت للشراء بس، ومش بيتحوّل ولا بيتسحب', 'REWARD_LOCKED');
  }
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new ApiError(422, 'المبلغ غير صالح', 'BAD_AMOUNT');
  }

  const result = await prisma.$transaction(async (tx) => {
    if (idempotencyKey) {
      const seen = await tx.walletEntry.findFirst({
        where: { account: { userId }, refType: 'transfer', refId: idempotencyKey },
        select: { id: true }
      });
      if (seen) return { applied: false };
    }

    // Both legs share refType/refId (one transfer, one ref), so each leg gets
    // its own idempotency key: the unique column must never see a duplicate.
    const debit = await applyEntryTx(tx, {
      userId,
      kind: from,
      delta: -amount,
      reason: 'TRANSFER_OUT',
      refType: 'transfer',
      refId: idempotencyKey,
      idempotencyKey: idempotencyKey ? `${idempotencyKey}:out` : undefined,
      note
    });
    const credit = await applyEntryTx(tx, {
      userId,
      kind: to,
      delta: amount,
      reason: 'TRANSFER_IN',
      refType: 'transfer',
      refId: idempotencyKey,
      idempotencyKey: idempotencyKey ? `${idempotencyKey}:in` : undefined,
      note
    });
    return { applied: true, debit, credit };
  });

  const balances = await getBalances(userId);
  return { ...result, balances };
}

/**
 * Same logic as applyEntry but participates in an existing transaction.
 *
 * Idempotency here is a pre-check plus the unique index. A duplicate key in a
 * concurrent transaction makes our insert fail, which aborts the whole outer
 * transaction — that is the desired outcome: the second writer rolls back
 * instead of writing twice. Callers that need a graceful "already applied"
 * answer should use applyEntry, which catches the violation.
 */
async function applyEntryTx(tx: Prisma.TransactionClient, input: EntryInput): Promise<EntryResult> {
  const { userId, kind, delta, reason, refType, refId, note, idempotencyKey } = input;
  if (idempotencyKey) {
    const existing = await findByKey(tx, userId, idempotencyKey, refType);
    if (existing) return { kind, balance: existing.balanceAfter, applied: false, entryId: existing.id };
  }
  if (kind === 'PLAY') {
    const user = await tx.user.update({
      where: { id: userId },
      data: { pointsBalance: { increment: delta } },
      select: { pointsBalance: true }
    });
    if (user.pointsBalance < 0) throw new ApiError(422, 'رصيد النقاط غير كافٍ', 'INSUFFICIENT_POINTS');
    const entry = await tx.pointsLedger.create({
      data: {
        userId,
        amount: delta,
        reason: 'ADMIN_ADJUSTMENT',
        refType: refType ?? 'wallet',
        refId: refId ?? null,
        note: note ?? reason,
        balanceAfter: user.pointsBalance
      },
      select: { id: true }
    });
    return { kind, balance: user.pointsBalance, applied: true, entryId: entry.id };
  }

  const account = await tx.walletAccount.upsert({
    where: { userId_kind: { userId, kind } },
    create: { userId, kind, balance: 0 },
    update: {}
  });
  const next = account.balance + delta;
  if (next < 0) throw new ApiError(422, 'الرصيد غير كافٍ في هذه المحفظة', 'INSUFFICIENT_FUNDS');
  const updated = await tx.walletAccount.update({
    where: { id: account.id },
    data: { balance: next },
    select: { balance: true }
  });
  const entry = await tx.walletEntry.create({
    data: {
      accountId: account.id,
      kind,
      delta,
      balanceAfter: updated.balance,
      reason,
      refType: refType ?? null,
      refId: refId ?? null,
      idempotencyKey: idempotencyKey ?? null,
      note: note ?? null
    },
    select: { id: true }
  });
  return { kind, balance: updated.balance, applied: true, entryId: entry.id };
}

/** Grants the daily demo top-up, once per UTC day, capped at MAX_DEMO_BALANCE. */
export async function claimDailyDemo(userId: string) {
  await ensureAccounts(userId);
  const day = new Date().toISOString().slice(0, 10);
  const balances = await getBalances(userId);
  if (balances.DEMO >= MAX_DEMO_BALANCE) {
    throw new ApiError(422, 'وصلت للحد الأقصى لرصيد التجربة', 'DEMO_CAP');
  }
  const grant = Math.min(DAILY_DEMO_GRANT, MAX_DEMO_BALANCE - balances.DEMO);
  const res = await applyEntry({
    userId,
    kind: 'DEMO',
    delta: grant,
    reason: 'DAILY_DEMO',
    refType: 'daily-demo',
    idempotencyKey: `demo:${day}`,
    note: 'رصيد تجربة يومي'
  });
  if (!res.applied) throw new ApiError(429, 'استلمت رصيد التجربة اليوم بالفعل', 'ALREADY_CLAIMED');
  return { granted: grant, balance: res.balance };
}

export type WalletHistoryItem = {
  id: string;
  ledger: LedgerKind;
  delta: number;
  balanceAfter: number;
  reason: string;
  refType: string | null;
  refId: string | null;
  note: string | null;
  createdAt: string;
};

/** Unified, read-only transaction history across all four ledgers. */
export async function history(userId: string, opts: { kind?: LedgerKind; take?: number } = {}) {
  const take = Math.min(200, Math.max(1, opts.take ?? 50));
  const [points, wallet] = await Promise.all([
    opts.kind && opts.kind !== 'PLAY'
      ? Promise.resolve([])
      : prisma.pointsLedger.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take,
          select: {
            id: true,
            amount: true,
            balanceAfter: true,
            reason: true,
            refType: true,
            refId: true,
            note: true,
            createdAt: true
          }
        }),
    opts.kind === 'PLAY'
      ? Promise.resolve([])
      : prisma.walletEntry.findMany({
          where: { account: { userId }, ...(opts.kind ? { kind: opts.kind } : {}) },
          orderBy: { createdAt: 'desc' },
          take,
          select: {
            id: true,
            kind: true,
            delta: true,
            balanceAfter: true,
            reason: true,
            refType: true,
            refId: true,
            note: true,
            createdAt: true
          }
        })
  ]);

  const items: WalletHistoryItem[] = [
    ...points.map((p) => ({
      id: p.id,
      ledger: 'PLAY' as const,
      delta: p.amount,
      balanceAfter: p.balanceAfter,
      reason: p.reason,
      refType: p.refType,
      refId: p.refId,
      note: p.note,
      createdAt: p.createdAt.toISOString()
    })),
    ...wallet.map((w) => ({
      id: w.id,
      ledger: w.kind as LedgerKind,
      delta: w.delta,
      balanceAfter: w.balanceAfter,
      reason: w.reason,
      refType: w.refType,
      refId: w.refId,
      note: w.note,
      createdAt: w.createdAt.toISOString()
    }))
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return items.slice(0, take);
}
