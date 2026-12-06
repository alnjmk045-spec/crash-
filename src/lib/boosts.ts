import { prisma } from './db';
import { ApiError } from './http';

/**
 * Paid push toward the trending rail.
 *
 * A boost buys a time window in which a profile or a video counts for more when
 * something ranks content. The ranking query is not edited here: it reads
 * `boostedUserIds()` (or `boostMultiplierFor`) and applies the weight itself.
 * Points only, and nothing in this module touches EGP or the casino.
 */

/** Price of one 24-hour boost, in points. */
export const DEFAULT_BOOST_PRICE_POINTS = 2_000;

/** Setting key that overrides the price. */
export const BOOST_PRICE_SETTING = 'boost.pricePoints';

/** How much a boosted account is weighted relative to an unboosted one. */
export const BOOST_WEIGHT = 3;

/** Windows a member can buy, in hours. */
export const BOOST_HOURS = [24, 48, 72] as const;
export const MAX_BOOST_HOURS = 72;

export type BoostHours = (typeof BOOST_HOURS)[number];

/** What a window costs: the daily price per started day. */
export function boostCost(pricePerDay: number, hours: number): number {
  const h = Math.min(MAX_BOOST_HOURS, Math.max(1, Math.floor(hours)));
  const days = Math.ceil(h / 24);
  return Math.max(0, Math.floor(pricePerDay)) * days;
}

/** Where a window bought now ends. */
export function boostEnd(from: Date, hours: number): Date {
  const h = Math.min(MAX_BOOST_HOURS, Math.max(1, Math.floor(hours)));
  return new Date(from.getTime() + h * 60 * 60 * 1000);
}

export function parseBoostHours(raw: unknown): BoostHours {
  const n = Math.floor(Number(raw));
  return (BOOST_HOURS as readonly number[]).includes(n) ? (n as BoostHours) : 24;
}

/** The price in force right now, per 24 hours. */
export async function boostPrice(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key: BOOST_PRICE_SETTING } }).catch(() => null);
  const n = Number(row?.value);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_BOOST_PRICE_POINTS;
  return Math.min(Math.floor(n), 1_000_000);
}

/** Buys a window. The points leave and the window opens in one transaction. */
export async function buyBoost(userId: string, hours: number) {
  const h = parseBoostHours(hours);
  const cost = boostCost(await boostPrice(), h);
  const now = new Date();
  const endsAt = boostEnd(now, h);

  return prisma.$transaction(async (tx) => {
    const debited = await tx.user.updateMany({
      where: { id: userId, pointsBalance: { gte: cost } },
      data: { pointsBalance: { decrement: cost } }
    });
    if (debited.count === 0) throw new ApiError(400, 'النقاط مش كافية للبوست.', 'INSUFFICIENT_POINTS');

    const payer = await tx.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } });

    const boost = await tx.profileBoost.create({ data: { userId, points: cost, startsAt: now, endsAt } });

    await tx.pointsLedger.create({
      data: {
        userId,
        amount: -cost,
        reason: 'BOOST_PURCHASE',
        refType: 'profile_boost',
        refId: boost.id,
        note: `بوست ${h} ساعة`,
        idempotencyKey: `boost:${boost.id}`,
        balanceAfter: payer?.pointsBalance ?? 0
      }
    });

    return { id: boost.id, hours: h, points: cost, endsAt, balance: payer?.pointsBalance ?? 0 };
  });
}

/** Everyone with a live boost right now. The trending query reads this set. */
export async function boostedUserIds(now = new Date()): Promise<string[]> {
  const rows = await prisma.profileBoost.findMany({
    where: { startsAt: { lte: now }, endsAt: { gt: now }, cancelledAt: null },
    select: { userId: true },
    distinct: ['userId']
  });
  return rows.map((r) => r.userId);
}

/** Weight per user, for a query that wants a multiplier rather than a set. */
export async function boostMultiplierFor(userIds: string[], now = new Date()): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (userIds.length === 0) return map;
  const rows = await prisma.profileBoost.findMany({
    where: { userId: { in: userIds }, startsAt: { lte: now }, endsAt: { gt: now }, cancelledAt: null },
    select: { userId: true },
    distinct: ['userId']
  });
  for (const r of rows) map.set(r.userId, BOOST_WEIGHT);
  return map;
}

/** The member's own live window, if any. */
export async function myActiveBoost(userId: string, now = new Date()) {
  return prisma.profileBoost.findFirst({
    where: { userId, startsAt: { lte: now }, endsAt: { gt: now }, cancelledAt: null },
    orderBy: { endsAt: 'desc' }
  });
}
