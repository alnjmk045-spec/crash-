import { z } from 'zod';
import { prisma } from './db';
import { ApiError } from './http';

/** Partner coupons: the platform shows a code, the business honours the discount. */

const httpUrl = z.string().trim().max(500).refine((v) => /^https?:\/\//i.test(v), 'اللينك لازم يبدأ بـ http');

export const couponSchema = z.object({
  business: z.string().trim().min(2).max(80),
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(300).optional().or(z.literal('')),
  code: z.string().trim().min(2).max(40),
  discountText: z.string().trim().min(2).max(40),
  url: httpUrl.optional().or(z.literal('')),
  maxClaims: z.coerce.number().int().min(1).max(100000).optional(),
  endsAt: z.string().trim().optional().or(z.literal(''))
});

/** Coupons a member can see right now. */
export async function liveCoupons() {
  const now = new Date();
  return prisma.coupon.findMany({
    where: {
      active: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }
      ]
    },
    orderBy: { createdAt: 'desc' },
    take: 60
  });
}

/** Claims a coupon for a member and returns the code. One claim per member per coupon. */
export async function claimCoupon(userId: string, couponId: string) {
  const coupon = await prisma.coupon.findUnique({ where: { id: couponId } });
  if (!coupon || !coupon.active) throw new ApiError(404, 'الكوبون مش متاح.', 'COUPON_UNAVAILABLE');
  const now = new Date();
  if (coupon.endsAt && coupon.endsAt < now) throw new ApiError(410, 'الكوبون انتهى.', 'COUPON_EXPIRED');
  if (coupon.maxClaims !== null && coupon.claims >= coupon.maxClaims) {
    throw new ApiError(409, 'الكوبون خلص.', 'COUPON_SOLD_OUT');
  }

  const existing = await prisma.couponClaim.findUnique({ where: { couponId_userId: { couponId, userId } } });
  if (existing) return { code: coupon.code, alreadyClaimed: true };

  await prisma.$transaction([
    prisma.couponClaim.create({ data: { couponId, userId } }),
    prisma.coupon.update({ where: { id: couponId }, data: { claims: { increment: 1 } } })
  ]).catch((e) => {
    if ((e as { code?: string }).code === 'P2002') return null;
    throw e;
  });
  return { code: coupon.code, alreadyClaimed: false };
}
