import { z } from 'zod';
import { prisma } from './db';
import { ApiError } from './http';
import { debitOfferCreditsTx, getOfferSpendSettings } from './offerwall';

/**
 * Internal digital-services store.
 *
 * Money is manual: a member requests a product, pays the owner directly outside
 * the platform, and root marks the order paid. Nothing here charges a card, no
 * gateway is involved, and points never enter the picture. The platform
 * commission is recorded on the order so root's books show what the platform
 * keeps from each sale.
 */

export const productSchema = z.object({
  name: z.string().trim().min(3, 'الاسم قصير').max(80),
  description: z.string().trim().max(400).optional().or(z.literal('')),
  priceEgp: z.coerce.number().min(1, 'السعر لازم يكون أكبر من صفر').max(100000),
  commissionPercent: z.coerce.number().int().min(0).max(90).default(20),
  active: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional()
});

export const orderSchema = z.object({
  productId: z.string().trim().min(1),
  note: z.string().trim().max(300).optional().or(z.literal('')),
  /** Offerwall credits the member wants to spend on this order. */
  useCredits: z.coerce.number().int().min(0).max(1_000_000).optional()
});

export const ORDER_STATUSES = ['REQUESTED', 'PAID', 'DELIVERED', 'CANCELED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const STATUS_AR: Record<OrderStatus, string> = {
  REQUESTED: 'طلب جديد — في انتظار الدفع',
  PAID: 'مدفوع',
  DELIVERED: 'اتسلّم',
  CANCELED: 'ملغي'
};

export function statusLabel(status: OrderStatus) {
  return STATUS_AR[status];
}

/** Commission kept by the platform for a sale, rounded to the piaster. */
export function commissionFor(priceCents: number, percent: number): number {
  if (percent <= 0) return 0;
  return Math.round((priceCents * percent) / 100);
}

export type ProductView = {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  currency: string;
  active: boolean;
  sortOrder: number;
};

export async function listProducts(includeInactive = false) {
  return prisma.storeProduct.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }]
  });
}

export async function myOrders(userId: string) {
  const orders = await prisma.storeOrder.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 30,
    include: { product: { select: { name: true } } }
  });
  return orders.map((o) => ({
    id: o.id,
    product: o.product.name,
    priceCents: o.priceCents,
    discountCents: o.discountCents,
    creditsUsed: o.creditsUsed,
    currency: o.currency,
    status: o.status as OrderStatus,
    statusLabel: statusLabel(o.status as OrderStatus),
    note: o.note,
    createdAt: o.createdAt
  }));
}

/** A member asks for a product. No money moves here; root confirms the payment. */
export async function requestOrder(userId: string, input: z.infer<typeof orderSchema>) {
  const body = orderSchema.parse(input);
  const product = await prisma.storeProduct.findUnique({ where: { id: body.productId } });
  if (!product || !product.active) throw new ApiError(404, 'المنتج مش متاح.', 'PRODUCT_UNAVAILABLE');
  const open = await prisma.storeOrder.findFirst({
    where: { userId, productId: product.id, status: { in: ['REQUESTED', 'PAID'] } }
  });
  if (open) throw new ApiError(409, 'عندك طلب مفتوح للمنتج ده بالفعل.', 'ORDER_EXISTS');
  const spend = await getOfferSpendSettings();
  const requested = Math.max(0, Math.floor(body.useCredits ?? 0));
  const maxDiscountCents = Math.floor((product.priceCents * spend.storeDiscountMaxPercent) / 100);
  const credits = Math.min(requested, Math.floor((maxDiscountCents / 100) * spend.creditsPerEgp));
  const discountCents = Math.min(maxDiscountCents, Math.floor((credits / spend.creditsPerEgp) * 100));
  const chargedCents = Math.max(0, product.priceCents - discountCents);

  return prisma.$transaction(async (tx) => {
    const order = await tx.storeOrder.create({
      data: {
        productId: product.id,
        userId,
        priceCents: product.priceCents,
        discountCents,
        creditsUsed: credits,
        commissionCents: commissionFor(chargedCents, product.commissionPercent),
        currency: product.currency,
        note: body.note ? body.note : null
      }
    });
    if (credits > 0) {
      await debitOfferCreditsTx(tx, {
        userId,
        credits,
        kind: 'STORE_DISCOUNT',
        orderId: order.id,
        note: 'store order discount'
      });
    }
    return order;
  });
}

/** Root moves an order along: mark paid, mark delivered, or cancel it. */
export async function setOrderStatus(orderId: string, status: OrderStatus, actorId: string, reference?: string) {
  const order = await prisma.storeOrder.findUnique({ where: { id: orderId } });
  if (!order) throw new ApiError(404, 'الطلب مش موجود.', 'ORDER_NOT_FOUND');
  if (order.status === 'CANCELED') throw new ApiError(409, 'الطلب ملغي.', 'ORDER_CANCELED');
  if (status === 'REQUESTED') throw new ApiError(400, 'حالة غير صحيحة.', 'BAD_STATUS');
  return prisma.storeOrder.update({
    where: { id: orderId },
    data: {
      status,
      reviewedBy: actorId,
      reviewedAt: new Date(),
      reference: reference ? reference.slice(0, 120) : order.reference
    }
  });
}

/** Sales and commission totals for root's books. */
export async function storeTotals() {
  const rows = await prisma.storeOrder.groupBy({
    by: ['status'],
    _count: { _all: true },
    _sum: { priceCents: true, commissionCents: true }
  });
  return rows.map((r) => ({
    status: r.status as OrderStatus,
    count: r._count._all,
    salesCents: r._sum.priceCents ?? 0,
    commissionCents: r._sum.commissionCents ?? 0
  }));
}
