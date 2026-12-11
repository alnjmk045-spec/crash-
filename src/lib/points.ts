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

/** Default ceiling for the combined earn multiplier on redeemable points. */
export const DEFAULT_EARN_MULTIPLIER_CAP = 2;

/**
 * The multiplier actually applied to an earning: paid membership × VIP ladder,
 * capped. A paid membership can never push redeemable points past the cap, so
 * paying for a tier cannot buy an unbounded EGP withdrawal rate.
 */
export function combinedEarnMultiplier(membershipMultiplier: number, vipMultiplier: number, cap: number): number {
  const combined = Math.max(1, membershipMultiplier) * Math.max(1, vipMultiplier);
  const limit = Number.isFinite(cap) && cap >= 1 ? cap : DEFAULT_EARN_MULTIPLIER_CAP;
  return Math.min(combined, limit);
}

/** The points actually credited for a base reward, after the capped multiplier. */
export function boostedPoints(base: number, membershipMultiplier: number, vipMultiplier: number, cap: number): number {
  if (base <= 0) return base;
  return Math.round(base * combinedEarnMultiplier(membershipMultiplier, vipMultiplier, cap));
}

/** Cap from the `points.multiplierCap` setting; ×2 unless root sets something else. */
export async function earnMultiplierCap(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key: 'points.multiplierCap' } }).catch(() => null);
  const n = Number(row?.value);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_EARN_MULTIPLIER_CAP;
  return Math.min(Math.round(n), 10);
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
   * Apply the earn multiplier (paid membership × VIP ladder), capped by the
   * `points.multiplierCap` setting (default ×2). Only earnings should set this
   * — refunds, admin adjustments and referral bonuses are paid at face value so
   * the multiplier can never be farmed.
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
export async function awardPoints(input: AwardInput, client?: Prisma.TransactionClient) {
  if (!Number.isInteger(input.amount) || input.amount === 0) {
    throw new Error('Points amount must be a non-zero integer');
  }

  // Resolve the multiplier before opening the transaction so the ledger row and
  // the cached balance always agree on the exact amount awarded.
  //
  // Both boosts (paid membership and the VIP ladder) apply to earnings that are
  // redeemable for EGP, so the combined multiplier is capped. Kareem's decision
  // (2026-12-04): a cap, configurable through the `points.multiplierCap`
  // setting, default ×2. Existing balances are untouched: the cap only applies
  // to earnings awarded from here on.
  let amount = input.amount;
  let multiplier = 1;
  let membershipMultiplier = 1;
  let vipMultiplier = 1;
  let cap = DEFAULT_EARN_MULTIPLIER_CAP;
  if (input.boost && input.amount > 0) {
    const { getMembership } = await import('./membership');
    const membership = await getMembership(input.userId);
    const current = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { pointsBalance: true }
    });
    membershipMultiplier = membership.multiplier;
    vipMultiplier = multiplierForPoints(current?.pointsBalance ?? 0);
    cap = await earnMultiplierCap();
    multiplier = combinedEarnMultiplier(membershipMultiplier, vipMultiplier, cap);
    amount = boostedPoints(input.amount, membershipMultiplier, vipMultiplier, cap);
  }

  const rawCombined = Math.max(1, membershipMultiplier) * Math.max(1, vipMultiplier);
  const note =
    rawCombined > 1
      ? [
          input.note,
          membershipMultiplier > 1 ? `membership x${membershipMultiplier}` : null,
          vipMultiplier > 1 ? `vip x${vipMultiplier}` : null,
          rawCombined > multiplier ? `cap x${cap}` : null
        ]
          .filter(Boolean)
          .join(' · ')
      : input.note;

  const run = async (tx: Prisma.TransactionClient) => {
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
  };
  // A caller that already holds a transaction (the top-up confirmation) passes
  // it in, so its ledger row and the caller's own state change commit or roll
  // back together. Everyone else gets the usual single transaction.
  return client ? run(client) : prisma.$transaction(run);
}

export { POINTS_RULES } from './points-rules';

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
