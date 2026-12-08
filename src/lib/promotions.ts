import { prisma } from './db';
import { ApiError } from './http';

/**
 * ترويج — internal promotion, phase 1.
 *
 * The owner creates the products in admin (name, price, duration, stock); a
 * member buys one with points; the order fixes its own window at purchase time;
 * the window closes itself. Nothing here touches EGP, the casino, or a cash-out
 * path, and no product price is ever invented in code: if there is no active
 * product row, there is nothing to buy.
 */

/** Points ledger reason for a promotion bought with points. */
export const PROMOTION_POINTS_REASON = 'PROMOTION_PURCHASE' as const;

/** Hard ceiling on a single window, so a bad product row cannot sell forever. */
export const MAX_PROMOTION_DAYS = 365;

export type PromotionTarget = { type: 'VIDEO' | 'PROFILE' | 'PLATFORM'; id?: string | null };

/** Where a window bought now ends, in whole days, clamped to the ceiling. */
export function promotionEnd(from: Date, durationDays: number): Date {
  const days = Math.min(MAX_PROMOTION_DAYS, Math.max(1, Math.floor(durationDays)));
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

/** The catalog a member sees: active products, in the owner's order. */
export async function activePromotionProducts() {
  return prisma.promotionProduct.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }]
  });
}

/** Closes every window whose time is up. Safe to call on any request. */
export async function expirePromotions(now: Date = new Date()): Promise<number> {
  const res = await prisma.promotionOrder.updateMany({
    where: { status: 'ACTIVE', endsAt: { lte: now } },
    data: { status: 'EXPIRED' }
  });
  return res.count;
}

/** What is live right now, for the surface that renders the placement. */
export async function activePlacements(kind?: 'FEATURED' | 'VERIFIED_BADGE' | 'UPLOAD_SLOTS' | 'BANNER_SLOT', now: Date = new Date()) {
  return prisma.promotionOrder.findMany({
    where: { status: 'ACTIVE', endsAt: { gt: now }, ...(kind ? { kind } : {}) },
    orderBy: { endsAt: 'asc' }
  });
}

/**
 * Buys one product with points.
 *
 * Order of checks matters: a product that is off, out of stock, or priced in cash
 * is refused before any balance is read, and the balance is checked before the
 * ledger row is written. The points leave and the order opens together, so a
 * member can never be charged for a placement that was not created.
 */
export async function buyPromotionWithPoints(input: {
  userId: string;
  productId: string;
  target?: PromotionTarget;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const product = await prisma.promotionProduct.findUnique({ where: { id: input.productId } });
  if (!product || !product.active) {
    throw new ApiError(404, 'العرض غير متاح', 'PROMOTION_UNAVAILABLE');
  }
  if (product.priceKind !== 'POINTS') {
    throw new ApiError(422, 'العرض ده بيتدفع كاش، مش بالنقاط', 'PROMOTION_NOT_POINTS');
  }
  if (product.stock !== null && product.stock <= 0) {
    throw new ApiError(409, 'العرض خلص', 'PROMOTION_SOLD_OUT');
  }

  const user = await prisma.user.findUnique({ where: { id: input.userId }, select: { pointsBalance: true } });
  if (!user) throw new ApiError(404, 'الحساب غير موجود', 'NOT_FOUND');
  if (user.pointsBalance < product.pricePoints) {
    throw new ApiError(422, 'نقاطك مش كفاية للعرض ده', 'PROMOTION_INSUFFICIENT_POINTS');
  }

  const endsAt = promotionEnd(now, product.durationDays);

  // One transaction: the order, the stock claim and the points all land together,
  // so a member is never charged for a placement that was not created, and never
  // given one without paying.
  return prisma.$transaction(async (tx) => {
    const order = await tx.promotionOrder.create({
      data: {
        productId: product.id,
        userId: input.userId,
        kind: product.kind,
        priceKind: product.priceKind,
        pricePoints: product.pricePoints,
        priceCents: product.priceCents,
        currency: product.currency,
        durationDays: product.durationDays,
        status: 'ACTIVE',
        targetType: input.target?.type ?? null,
        targetId: input.target?.id ?? null,
        startsAt: now,
        endsAt
      }
    });

    if (product.stock !== null) {
      // Conditional decrement: two buyers racing for the last unit cannot both win.
      const claimed = await tx.promotionProduct.updateMany({
        where: { id: product.id, stock: { gt: 0 } },
        data: { stock: { decrement: 1 } }
      });
      if (claimed.count === 0) throw new ApiError(409, 'العرض خلص', 'PROMOTION_SOLD_OUT');
    }

    if (product.pricePoints > 0) {
      // Conditional debit: the balance check above is a courtesy, this is the rule.
      const debited = await tx.user.updateMany({
        where: { id: input.userId, pointsBalance: { gte: product.pricePoints } },
        data: { pointsBalance: { decrement: product.pricePoints } }
      });
      if (debited.count === 0) {
        throw new ApiError(422, 'نقاطك مش كفاية للعرض ده', 'PROMOTION_INSUFFICIENT_POINTS');
      }
      const fresh = await tx.user.findUnique({ where: { id: input.userId }, select: { pointsBalance: true } });
      const ledger = await tx.pointsLedger.create({
        data: {
          userId: input.userId,
          amount: -product.pricePoints,
          reason: PROMOTION_POINTS_REASON,
          refType: 'promotionOrder',
          refId: order.id,
          note: product.name,
          idempotencyKey: `promotion:${order.id}`,
          balanceAfter: fresh?.pointsBalance ?? 0
        }
      });
      await tx.promotionOrder.update({ where: { id: order.id }, data: { ledgerId: ledger.id } });
    }

    return order;
  });
}
