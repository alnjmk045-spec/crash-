import { Prisma, PointsReason } from '@prisma/client';
import { prisma } from './db';

/** Level curve: level n requires 100 * (n-1)^1.6 total points (capped at 100). */
export function levelForPoints(points: number): number {
  if (points < 0) return 1;
  let level = 1;
  while (level < 100 && points >= levelThreshold(level + 1)) level++;
  return level;
}

export function levelThreshold(level: number): number {
  if (level <= 1) return 0;
  return Math.round(100 * Math.pow(level - 1, 1.6));
}

export function pointsToNextLevel(points: number): { level: number; current: number; next: number; remaining: number } {
  const level = levelForPoints(points);
  const current = levelThreshold(level);
  const next = levelThreshold(level + 1);
  return { level, current, next, remaining: Math.max(0, next - points) };
}

export type AwardInput = {
  userId: string;
  amount: number;
  reason: PointsReason;
  refType?: string;
  refId?: string;
  note?: string;
  idempotencyKey?: string;
};

/**
 * Appends to the points ledger and updates the cached balance atomically.
 * Idempotent when idempotencyKey is supplied (returns the existing entry).
 * Points are NOT money and can never be converted to cash.
 */
export async function awardPoints(input: AwardInput) {
  if (!Number.isInteger(input.amount) || input.amount === 0) {
    throw new Error('Points amount must be a non-zero integer');
  }
  return prisma.$transaction(async (tx) => {
    if (input.idempotencyKey) {
      const existing = await tx.pointsLedger.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (existing) return { entry: existing, duplicate: true };
    }
    const user = await tx.user.update({
      where: { id: input.userId },
      data: { pointsBalance: { increment: input.amount } },
      select: { pointsBalance: true }
    });
    const entry = await tx.pointsLedger.create({
      data: {
        userId: input.userId,
        amount: input.amount,
        reason: input.reason,
        refType: input.refType,
        refId: input.refId,
        note: input.note,
        idempotencyKey: input.idempotencyKey,
        balanceAfter: user.pointsBalance
      }
    });
    return { entry, duplicate: false };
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
