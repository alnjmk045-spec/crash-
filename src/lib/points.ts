import { Prisma, PointsReason } from '@prisma/client';
import { prisma } from './db';
import { vipProgress, multiplierForPoints, VIP_TIERS, type VipProgress } from './levels';

/**
 * Level curve.
 *
 * The platform now uses a single, explicit VIP ladder (see `lib/levels.ts`):
 * six levels only, ending at VIP 6, with hard thresholds of
 * 1,000 → 3,000 → 6,000 → 10,000 → 15,000 → 21,000 points.
 *
 * `levelForPoints` is kept for the Telegram bot and legacy callers: it returns
 * the VIP level (1–6) and 0 for anyone who has not reached VIP 1 yet.
 */
export function levelForPoints(points: number): number {
  return vipProgress(points).level;
}

/** Total points required to reach `level`. Level 1 = 1,000 points. */
export function levelThreshold(level: number): number {
  if (level <= 1) return VIP_TIERS[0].threshold;
  const tier = VIP_TIERS.find((t) => t.level === level);
  return tier ? tier.threshold : VIP_TIERS[VIP_TIERS.length - 1].threshold;
}

export function pointsToNextLevel(points: number): VipProgress {
  return vipProgress(points);
}

export type AwardInput = {
  userId: string;
  amount: number;
  reason: PointsReason;
  refType?: string;
  refId?: string;
  note?: string;
  idempotencyKey?: string;
  /**
   * Apply the user's paid-membership multiplier (PRO x2 / ELITE x3).
   * Only earnings should set this — refunds, admin adjustments and referral
   * bonuses are paid at face value so the multiplier can never be farmed.
   */
  boost?: boolean;
};

/**
 * Appends to the points ledger and updates the cached balance atomically.
 * Idempotent when idempotencyKey is supplied (returns the existing entry).
 * Points are an in-app reward currency. They can be exchanged for real
 * earnings through the FORTRESS exchange (100 points = 1 EGP, minimum
 * MIN_REDEEM_POINTS) — see /api/points/redeem. They can never be bought
 * with money, and the exchange is one-way (points → earnings only).
 */
export async function awardPoints(input: AwardInput) {
  if (!Number.isInteger(input.amount) || input.amount === 0) {
    throw new Error('Points amount must be a non-zero integer');
  }

  // Resolve the multiplier before opening the transaction so the ledger row and
  // the cached balance always agree on the exact amount awarded.
  let amount = input.amount;
  let multiplier = 1;
  if (input.boost && input.amount > 0) {
    const { getMembership } = await import('./membership');
    const membership = await getMembership(input.userId);
    multiplier = membership.multiplier;
    if (multiplier > 1) amount = Math.round(input.amount * multiplier);
  }

  // VIP ladder bonus: every VIP level raises the earn rate (×1.1 → ×2).
  // Applied on top of any paid-membership multiplier, and only to positive
  // earnings so refunds and admin adjustments always stay at face value.
  let vipMultiplier = 1;
  if (input.boost && input.amount > 0) {
    const current = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { pointsBalance: true }
    });
    vipMultiplier = multiplierForPoints(current?.pointsBalance ?? 0);
    if (vipMultiplier > 1) amount = Math.round(amount * vipMultiplier);
  }

  const note =
    multiplier > 1 || vipMultiplier > 1
      ? [
          input.note,
          multiplier > 1 ? `membership x${multiplier}` : null,
          vipMultiplier > 1 ? `vip x${vipMultiplier}` : null
        ]
          .filter(Boolean)
          .join(' · ')
      : input.note;

  return prisma.$transaction(async (tx) => {
    if (input.idempotencyKey) {
      const existing = await tx.pointsLedger.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (existing) return { entry: existing, duplicate: true, multiplier, amount: existing.amount };
    }
    const user = await tx.user.update({
      where: { id: input.userId },
      data: { pointsBalance: { increment: amount } },
      select: { pointsBalance: true }
    });
    const entry = await tx.pointsLedger.create({
      data: {
        userId: input.userId,
        amount,
        reason: input.reason,
        refType: input.refType,
        refId: input.refId,
        note,
        idempotencyKey: input.idempotencyKey,
        balanceAfter: user.pointsBalance
      }
    });
    return { entry, duplicate: false, multiplier, amount };
  });
}

export const POINTS_RULES = {
  VIDEO_WATCHED: 2,
  SIGNUP_BONUS: 50,
  DAILY_LOGIN: 5,
  VIDEO_PUBLISHED: 20,
  VIDEO_LIKE_RECEIVED: 1,
  COMMENT_RECEIVED: 1,
  GAME_COMPLETED: 10,
  DAILY_CHALLENGE: 25,
  MAX_DAILY_GAME_POINTS: 150,
  MAX_DAILY_WATCH_POINTS: 400
} as const;

/** 1 point = 0.01 EGP. 1,000 points = 10 EGP. */
export const POINTS_PER_EGP = 100;
export const MIN_REDEEM_POINTS = 5000;

export function pointsToEgp(points: number): number {
  return Math.round((points / POINTS_PER_EGP) * 100) / 100;
}

/** Points earned today for a given reason family (used for daily caps). */
export async function earnedToday(userId: string, reasons: PointsReason[]): Promise<number> {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const rows = await prisma.pointsLedger.aggregate({
    where: { userId, reason: { in: reasons }, createdAt: { gte: since }, amount: { gt: 0 } },
    _sum: { amount: true }
  });
  return rows._sum.amount ?? 0;
}

export function isPrismaUniqueError(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}
