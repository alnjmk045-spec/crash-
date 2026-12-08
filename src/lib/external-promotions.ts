import { prisma } from './db';
import { ApiError } from './http';
import { audit } from './audit';
import { notify } from './notify';
import { awardPoints } from './points';

/**
 * ترويج خارجي — external promotion, sold by us and supplied by a panel.
 *
 * Three rules hold this module together:
 *  1. The only price is the service row the owner edits. Nothing here invents a
 *     price, and a service with no price or no range cannot be bought.
 *  2. An order is paid in points at purchase time, from the member's own balance.
 *     Points are money that already reached the platform, so an order never
 *     leaves on credit.
 *  3. Nothing reaches a provider until a provider exists. The adapter is one
 *     function; with no base URL and key in settings it returns "not configured"
 *     and the order waits in the admin queue for a human to fulfil it.
 */

export const EXTERNAL_PURCHASE_REASON = 'EXTERNAL_PROMOTION_PURCHASE' as const;
export const EXTERNAL_REFUND_REASON = 'EXTERNAL_PROMOTION_REFUND' as const;

export type ExternalAction = 'DELIVER' | 'FAIL';

/** Points a member pays for a quantity, rounded up so a fractional rate never
 *  leaves the platform short. The service row is the only source of price. */
export function externalPricePoints(pricePointsPer1000: number, quantity: number): number {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new ApiError(422, 'اكتب كمية صحيحة', 'BAD_QUANTITY');
  }
  if (!Number.isInteger(pricePointsPer1000) || pricePointsPer1000 <= 0) {
    throw new ApiError(409, 'الخدمة دي مش متسعّرة', 'SERVICE_NOT_PRICED');
  }
  return Math.ceil((quantity * pricePointsPer1000) / 1000);
}

/** What a member may buy: on, priced, with a usable range. */
export async function activeExternalServices() {
  const rows = await prisma.promotionService.findMany({
    where: { active: true, pricePointsPer1000: { gt: 0 } },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }]
  });
  return rows.filter((r) => r.maxQuantity >= r.minQuantity && r.minQuantity > 0);
}

/** Whether a panel is wired at all. The owner fills these in settings. */
export async function externalProviderConfigured(): Promise<boolean> {
  const rows = await prisma.setting.findMany({ where: { key: { in: ['smmBaseUrl', 'smmApiKey'] } } });
  const map = new Map(rows.map((r) => [r.key, String(r.value ?? '').trim()]));
  return Boolean(map.get('smmBaseUrl') && map.get('smmApiKey'));
}

export type ProviderResult =
  | { ok: true; providerOrderId: string }
  | { ok: false; reason: 'PROVIDER_NOT_CONFIGURED' | 'SERVICE_NOT_MAPPED' };

/**
 * The provider seam. One function takes an order and returns the panel's order
 * id, so connecting a panel later is one adapter and not a rewrite. It does not
 * speak HTTP yet on purpose: nothing is wired until the owner has an account and
 * has filled the base URL, the key and the service ids.
 */
export async function sendOrderToProvider(order: {
  id: string;
  serviceId: string;
  target: string;
  quantity: number;
}): Promise<ProviderResult> {
  if (!(await externalProviderConfigured())) return { ok: false, reason: 'PROVIDER_NOT_CONFIGURED' };
  const service = await prisma.promotionService.findUnique({
    where: { id: order.serviceId },
    select: { providerServiceId: true }
  });
  if (!service?.providerServiceId) return { ok: false, reason: 'SERVICE_NOT_MAPPED' };
  // The v2 SMM API call belongs here once a panel exists: POST {key, action:'add',
  // service, link, quantity} and read order id from the answer.
  return { ok: false, reason: 'PROVIDER_NOT_CONFIGURED' };
}

/**
 * Buys one external service with points.
 *
 * Checks run before any money moves: the service must be on and priced, the
 * quantity inside its range, the target non-empty, and the balance enough. The
 * debit, the ledger row and the order are one transaction, so a member can never
 * be charged for an order that was not created.
 */
export async function buyExternalService(input: {
  userId: string;
  serviceId: string;
  target: string;
  quantity: number;
}) {
  const service = await prisma.promotionService.findUnique({ where: { id: input.serviceId } });
  if (!service || !service.active) throw new ApiError(404, 'الخدمة دي مش متاحة', 'SERVICE_UNAVAILABLE');
  const quantity = Math.round(Number(input.quantity));
  if (!Number.isInteger(quantity) || quantity < service.minQuantity || quantity > service.maxQuantity) {
    throw new ApiError(
      422,
      `الكمية لازم تكون بين ${service.minQuantity.toLocaleString('en-US')} و ${service.maxQuantity.toLocaleString('en-US')}`,
      'BAD_QUANTITY'
    );
  }
  const target = (input.target ?? '').trim();
  if (target.length < 3 || target.length > 300) {
    throw new ApiError(422, 'اكتب لينك أو يوزر الهدف', 'BAD_TARGET');
  }
  const pricePoints = externalPricePoints(service.pricePointsPer1000, quantity);

  const user = await prisma.user.findUnique({ where: { id: input.userId }, select: { pointsBalance: true } });
  if (!user) throw new ApiError(404, 'الحساب غير موجود', 'NOT_FOUND');
  if (user.pointsBalance < pricePoints) {
    throw new ApiError(409, 'رصيدك مش كفاية للطلب ده', 'INSUFFICIENT_POINTS');
  }

  const order = await prisma.$transaction(async (tx) => {
    // The conditional decrement is the lock: two taps cannot spend the same points.
    const claimed = await tx.user.updateMany({
      where: { id: input.userId, pointsBalance: { gte: pricePoints } },
      data: { pointsBalance: { decrement: pricePoints } }
    });
    if (claimed.count === 0) throw new ApiError(409, 'رصيدك مش كفاية للطلب ده', 'INSUFFICIENT_POINTS');
    const after = await tx.user.findUniqueOrThrow({ where: { id: input.userId }, select: { pointsBalance: true } });
    const ledger = await tx.pointsLedger.create({
      data: {
        userId: input.userId,
        amount: -pricePoints,
        reason: EXTERNAL_PURCHASE_REASON,
        refType: 'external_order',
        note: `${service.name} — ${quantity.toLocaleString('en-US')} · ${target}`.slice(0, 300),
        balanceAfter: after.pointsBalance
      }
    });
    return tx.externalOrder.create({
      data: {
        serviceId: service.id,
        userId: input.userId,
        network: service.network,
        kind: service.kind,
        target,
        quantity,
        pricePoints,
        pricePointsPer1000: service.pricePointsPer1000,
        status: 'PAID',
        ledgerId: ledger.id
      }
    });
  });

  await audit({
    actorId: input.userId,
    action: 'EXTERNAL_ORDER_PLACE',
    targetType: 'external_order',
    targetId: order.id,
    metadata: { serviceId: service.id, network: service.network, kind: service.kind, quantity, pricePoints }
  });

  const owners = await prisma.user.findMany({
    where: { OR: [{ isRoot: true }, { role: 'ROOT_ADMIN' }], status: 'ACTIVE' },
    select: { id: true },
    take: 20
  });
  await Promise.all(
    owners.map((o) =>
      notify({
        userId: o.id,
        type: 'SYSTEM',
        title: 'طلب ترويج خارجي جديد',
        body: `${service.name} — ${quantity.toLocaleString('en-US')} · ${target}`.slice(0, 200),
        link: '/admin/promotions-external'
      }).catch(() => null)
    )
  );

  return order;
}

/**
 * The owner marks an order delivered, or fails it and the points go back.
 *
 * The status flip is the lock, and the refund carries an idempotency key tied to
 * the order, so failing twice cannot pay twice.
 */
export async function decideExternalOrder(args: {
  id: string;
  actorId: string;
  action: ExternalAction;
  note?: string | null;
}) {
  const order = await prisma.externalOrder.findUnique({ where: { id: args.id } });
  if (!order) throw new ApiError(404, 'الطلب مش موجود', 'NOT_FOUND');
  if (!['PAID', 'SENT_TO_PROVIDER'].includes(order.status)) {
    throw new ApiError(409, 'الطلب ده اتحسم خلاص', 'ALREADY_DECIDED');
  }
  const next = args.action === 'DELIVER' ? 'DELIVERED' : 'FAILED';
  const claimed = await prisma.externalOrder.updateMany({
    where: { id: order.id, status: { in: ['PAID', 'SENT_TO_PROVIDER'] } },
    data: {
      status: next,
      handledBy: args.actorId,
      note: args.note?.trim().slice(0, 300) || null,
      failureReason: args.action === 'FAIL' ? args.note?.trim().slice(0, 300) || null : null,
      deliveredAt: args.action === 'DELIVER' ? new Date() : null
    }
  });
  if (claimed.count === 0) throw new ApiError(409, 'الطلب ده اتحسم خلاص', 'ALREADY_DECIDED');

  let refundLedgerId: string | null = null;
  if (args.action === 'FAIL') {
    const res = await awardPoints({
      userId: order.userId,
      amount: order.pricePoints,
      reason: EXTERNAL_REFUND_REASON,
      refType: 'external_order',
      refId: order.id,
      note: `استرجاع طلب ترويج خارجي — ${order.target}`.slice(0, 300),
      idempotencyKey: `extrefund:${order.id}`
    });
    refundLedgerId = res.entry.id;
    await prisma.externalOrder.update({
      where: { id: order.id },
      data: { status: 'REFUNDED', refundLedgerId }
    });
  }

  await audit({
    actorId: args.actorId,
    action: args.action === 'DELIVER' ? 'EXTERNAL_ORDER_FULFIL' : 'EXTERNAL_ORDER_FAIL',
    targetType: 'external_order',
    targetId: order.id,
    metadata: { userId: order.userId, pricePoints: order.pricePoints, note: args.note ?? null, refundLedgerId }
  });
  await notify({
    userId: order.userId,
    type: 'SYSTEM',
    title: args.action === 'DELIVER' ? 'طلب الترويج خلص ✅' : 'طلب الترويج ما تمّش',
    body:
      args.action === 'DELIVER'
        ? `${order.quantity.toLocaleString('en-US')} — ${order.target}`.slice(0, 200)
        : `رجع لك ${order.pricePoints.toLocaleString('en-US')} نقطة. ${args.note?.trim() ?? ''}`.slice(0, 200),
    link: '/promotions'
  }).catch(() => null);

  return { status: args.action === 'DELIVER' ? ('DELIVERED' as const) : ('REFUNDED' as const), refundLedgerId };
}
