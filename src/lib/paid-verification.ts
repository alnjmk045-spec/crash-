import { Prisma } from '@prisma/client';
import { prisma } from './db';
import { ApiError } from './http';

/**
 * Paid verification badge.
 *
 * A member pays points when they submit a verification request and staff still
 * decide. A rejection returns the fee in full, so nobody pays for a decision
 * they did not get. Points only: this module never touches EGP, the wallet, a
 * deposit or a withdrawal.
 */

/** Fee for one verification request, in points. */
export const DEFAULT_VERIFICATION_PRICE_POINTS = 5_000;

/** Setting key that overrides the fee. 0 makes verification free again. */
export const VERIFICATION_PRICE_SETTING = 'verification.pricePoints';

/** Reads a price out of a setting value, falling back on anything unusable. */
export function parsePricePoints(raw: string | null | undefined, fallback: number): number {
  if (raw === null || raw === undefined || String(raw).trim() === '') return fallback;
  const n = Number(String(raw).trim());
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(Math.floor(n), 1_000_000);
}

/** The fee in force right now. */
export async function verificationPrice(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key: VERIFICATION_PRICE_SETTING } }).catch(() => null);
  return parsePricePoints(row?.value === null || row?.value === undefined ? null : String(row.value), DEFAULT_VERIFICATION_PRICE_POINTS);
}

export type SubmitInput = { reason: string; proofUrl: string | null };

/**
 * Creates the request and takes the fee in one transaction, so a request can
 * never exist without its payment or the other way round.
 */
export async function submitVerificationRequest(userId: string, input: SubmitInput) {
  const fee = await verificationPrice();

  return prisma.$transaction(async (tx) => {
    const created = await tx.verificationRequest.create({
      data: { userId, reason: input.reason, proofUrl: input.proofUrl, feePoints: fee }
    });

    if (fee > 0) {
      const debited = await tx.user.updateMany({
        where: { id: userId, pointsBalance: { gte: fee } },
        data: { pointsBalance: { decrement: fee } }
      });
      if (debited.count === 0) {
        throw new ApiError(400, 'النقاط مش كافية لرسوم التوثيق.', 'INSUFFICIENT_POINTS');
      }
      const payer = await tx.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } });
      await tx.pointsLedger.create({
        data: {
          userId,
          amount: -fee,
          reason: 'VERIFICATION_FEE',
          refType: 'verification_request',
          refId: created.id,
          note: 'رسوم طلب التوثيق',
          idempotencyKey: `verification-fee:${created.id}`,
          balanceAfter: payer?.pointsBalance ?? 0
        }
      });
    }

    return created;
  });
}

/**
 * Returns the fee after a rejection. Idempotent: a request that was already
 * refunded, or was free, is left alone.
 */
export async function refundVerificationFee(request: {
  id: string;
  userId: string;
  feePoints: number;
  feeRefundedAt: Date | null;
}) {
  if (request.feePoints <= 0 || request.feeRefundedAt) return { refunded: false, points: 0 };

  try {
    return await prisma.$transaction(async (tx) => {
      const marked = await tx.verificationRequest.updateMany({
        where: { id: request.id, feeRefundedAt: null },
        data: { feeRefundedAt: new Date() }
      });
      if (marked.count === 0) return { refunded: false, points: 0 };

      const user = await tx.user.update({
        where: { id: request.userId },
        data: { pointsBalance: { increment: request.feePoints } },
        select: { pointsBalance: true }
      });
      await tx.pointsLedger.create({
        data: {
          userId: request.userId,
          amount: request.feePoints,
          reason: 'VERIFICATION_REFUND',
          refType: 'verification_request',
          refId: request.id,
          note: 'استرداد رسوم التوثيق بعد الرفض',
          idempotencyKey: `verification-refund:${request.id}`,
          balanceAfter: user.pointsBalance
        }
      });
      return { refunded: true, points: request.feePoints };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return { refunded: false, points: 0 };
    }
    throw e;
  }
}
