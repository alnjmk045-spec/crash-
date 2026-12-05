import { EarningsReason, EarningsStatus, Prisma } from '@prisma/client';
import { prisma } from './db';
import { ApiError } from './http';

/**
 * Money ledger — completely separate from the points ledger.
 * All amounts are integer cents to avoid floating point errors.
 */
export type EarningInput = {
  userId: string;
  amountCents: number;
  reason: EarningsReason;
  campaignId?: string;
  currency?: string;
  refType?: string;
  refId?: string;
  note?: string;
  idempotencyKey?: string;
  status?: EarningsStatus;
};

export async function addEarning(input: EarningInput) {
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new ApiError(422, 'المبلغ يجب أن يكون عددًا صحيحًا موجبًا بالسنت', 'BAD_AMOUNT');
  }
  if (input.idempotencyKey) {
    const existing = await prisma.earningsLedger.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) return { entry: existing, duplicate: true };
  }
  const entry = await prisma.earningsLedger.create({
    data: {
      userId: input.userId,
      amountCents: input.amountCents,
      reason: input.reason,
      campaignId: input.campaignId,
      currency: input.currency ?? 'USD',
      refType: input.refType,
      refId: input.refId,
      note: input.note,
      idempotencyKey: input.idempotencyKey,
      status: input.status ?? 'PENDING'
    }
  });
  return { entry, duplicate: false };
}

export const WITHDRAW_WINDOW_MS = 24 * 60 * 60 * 1000;

export type WithdrawalWindow = {
  /** Requested in the last 24h, rejected ones excluded: they never left. */
  usedCents: number;
  remainingCents: number;
  /** When enough of the window frees up for `amountCents`, or null if it fits now. */
  resetsAt: Date | null;
};

/**
 * What a member has already asked to withdraw in the rolling 24 hours, and when
 * room frees up. The window is rolling, not calendar: the oldest request in it
 * ages out 24 hours after it was made.
 */
export async function withdrawalWindow(
  userId: string,
  capCents: number,
  amountCents = 0
): Promise<WithdrawalWindow> {
  const since = new Date(Date.now() - WITHDRAW_WINDOW_MS);
  const rows = await prisma.payout.findMany({
    where: { userId, requestedAt: { gte: since }, status: { not: 'REJECTED' } },
    select: { amountCents: true, requestedAt: true },
    orderBy: { requestedAt: 'asc' }
  });
  const usedCents = rows.reduce((sum, r) => sum + r.amountCents, 0);
  const remainingCents = Math.max(0, capCents - usedCents);
  if (capCents <= 0 || usedCents + amountCents <= capCents) {
    return { usedCents, remainingCents, resetsAt: null };
  }
  let freed = 0;
  for (const row of rows) {
    freed += row.amountCents;
    if (usedCents - freed + amountCents <= capCents) {
      return { usedCents, remainingCents, resetsAt: new Date(row.requestedAt.getTime() + WITHDRAW_WINDOW_MS) };
    }
  }
  const oldest = rows[0];
  return {
    usedCents,
    remainingCents,
    resetsAt: oldest ? new Date(oldest.requestedAt.getTime() + WITHDRAW_WINDOW_MS) : null
  };
}

/** Allowed state machine: PENDING -> VERIFIED -> APPROVED -> PAYABLE -> PAID. */
export const EARNINGS_TRANSITIONS: Record<EarningsStatus, EarningsStatus[]> = {
  PENDING: ['VERIFIED', 'REJECTED'],
  VERIFIED: ['APPROVED', 'REJECTED'],
  APPROVED: ['PAYABLE', 'REJECTED'],
  PAYABLE: ['PAID', 'REJECTED'],
  PAID: [],
  REJECTED: []
};

export function canTransition(from: EarningsStatus, to: EarningsStatus): boolean {
  return EARNINGS_TRANSITIONS[from]?.includes(to) ?? false;
}

export async function transitionEarning(
  id: string,
  to: EarningsStatus,
  opts: { actorId: string; note?: string }
) {
  const entry = await prisma.earningsLedger.findUnique({ where: { id } });
  if (!entry) throw new ApiError(404, 'قيد الأرباح غير موجود', 'NOT_FOUND');
  if (!canTransition(entry.status, to)) {
    throw new ApiError(409, `انتقال غير مسموح: ${entry.status} → ${to}`, 'BAD_TRANSITION');
  }
  const now = new Date();
  return prisma.earningsLedger.update({
    where: { id },
    data: {
      status: to,
      note: opts.note ?? entry.note,
      verifiedAt: to === 'VERIFIED' ? now : entry.verifiedAt,
      approvedAt: to === 'APPROVED' ? now : entry.approvedAt,
      paidAt: to === 'PAID' ? now : entry.paidAt
    }
  });
}

export type EarningsSummary = {
  pendingCents: number;
  verifiedCents: number;
  approvedCents: number;
  payableCents: number;
  paidCents: number;
  lifetimeCents: number;
};

export async function earningsSummary(userId: string): Promise<EarningsSummary> {
  const rows = await prisma.earningsLedger.groupBy({
    by: ['status'],
    where: { userId },
    _sum: { amountCents: true }
  });
  const get = (s: EarningsStatus) => rows.find((r) => r.status === s)?._sum.amountCents ?? 0;
  return {
    pendingCents: get('PENDING'),
    verifiedCents: get('VERIFIED'),
    approvedCents: get('APPROVED'),
    payableCents: get('PAYABLE'),
    paidCents: get('PAID'),
    lifetimeCents: rows.filter((r) => r.status !== 'REJECTED').reduce((a, r) => a + (r._sum.amountCents ?? 0), 0)
  };
}

/**
 * Real-money payouts are DISABLED unless an operator explicitly opts in with
 * PAYOUTS_ENABLED=true. This is deliberate: FORTRESS has no licence, no KYC and
 * no AML programme yet, so the safe default must be "off". Any deployment that
 * wants to move real money has to make that decision explicitly.
 */
export function isPayoutsEnabled(): boolean {
  return process.env.PAYOUTS_ENABLED === 'true';
}

/** Payouts that are still open and therefore hold a claim on the payable balance. */
const OPEN_PAYOUT_STATUSES = ['REQUESTED', 'APPROVED', 'PROCESSING'] as const;

/**
 * Cents already promised to an in-flight payout request.
 * Without this the same earnings could be requested (and paid) repeatedly.
 */
export async function reservedCents(userId: string): Promise<number> {
  const agg = await prisma.payout.aggregate({
    where: { userId, status: { in: [...OPEN_PAYOUT_STATUSES] } },
    _sum: { amountCents: true }
  });
  return agg._sum.amountCents ?? 0;
}

/** Payable minus anything already reserved by a pending payout request. */
export async function availableCents(userId: string): Promise<number> {
  const [summary, reserved] = await Promise.all([earningsSummary(userId), reservedCents(userId)]);
  return Math.max(0, summary.payableCents - reserved);
}

/**
 * Marks PAYABLE ledger entries as PAID (oldest first) once real money has left
 * the platform, so the balance cannot be withdrawn twice.
 */
export async function consumePayable(userId: string, amountCents: number, actorId: string) {
  let remaining = amountCents;
  const rows = await prisma.earningsLedger.findMany({
    where: { userId, status: 'PAYABLE' },
    orderBy: { createdAt: 'asc' },
    select: { id: true, amountCents: true }
  });
  for (const row of rows) {
    if (remaining <= 0) break;
    if (row.amountCents <= remaining) {
      // Whole row is being paid out.
      await transitionEarning(row.id, 'PAID', { actorId, note: 'تم الصرف' });
      remaining -= row.amountCents;
      continue;
    }
    // Partial withdrawal: split the row so the unused remainder stays PAYABLE.
    // Otherwise a 15 EGP withdrawal against a 25 EGP entry would silently burn 10 EGP.
    const source = await prisma.earningsLedger.findUnique({ where: { id: row.id } });
    if (!source) continue;
    await prisma.$transaction([
      prisma.earningsLedger.update({
        where: { id: row.id },
        data: { amountCents: row.amountCents - remaining }
      }),
      prisma.earningsLedger.create({
        data: {
          userId: source.userId,
          campaignId: source.campaignId,
          amountCents: remaining,
          currency: source.currency,
          reason: source.reason,
          status: 'PAID',
          refType: source.refType,
          refId: source.refId,
          note: 'تم الصرف (جزء من قيد)',
          verifiedAt: source.verifiedAt,
          approvedAt: source.approvedAt,
          paidAt: new Date()
        }
      })
    ]);
    remaining = 0;
  }
  return { consumedCents: amountCents - Math.max(0, remaining), shortfallCents: Math.max(0, remaining) };
}

export function centsToUsd(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}
