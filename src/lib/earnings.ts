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

export function isPayoutsEnabled(): boolean {
  return process.env.PAYOUTS_ENABLED === 'true' && Boolean(process.env.PAYMENT_PROVIDER);
}

export function centsToUsd(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}
