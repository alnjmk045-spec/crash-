import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { audit } from '@/lib/audit';
import { activateSubscription, planFor } from '@/lib/membership';
import { sendTelegramMessage } from '@/lib/telegram';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Review queue: every payment waiting for a human to confirm it. */
export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'settings.read');

    const url = new URL(req.url);
    const status = url.searchParams.get('status') || 'AWAITING_REVIEW';

    const orders = await prisma.paymentOrder.findMany({
      where: status === 'ALL' ? {} : { status: status as never },
      orderBy: { createdAt: 'asc' },
      take: 100,
      include: {
        user: { select: { id: true, username: true, email: true, telegramId: true } }
      }
    });

    return ok({
      items: orders.map((o) => ({
        id: o.id,
        tier: o.tier,
        months: o.months,
        amountCents: o.amountCents,
        currency: o.currency,
        method: o.method,
        status: o.status,
        reference: o.reference,
        note: o.note,
        createdAt: o.createdAt,
        user: o.user
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

const schema = z.object({
  orderId: z.string().min(1),
  action: z.enum(['approve', 'reject']),
  note: z.string().trim().max(300).optional()
});

/**
 * Approve or reject a claimed payment.
 *
 * Approving is the only path that creates a subscription, and it is gated on
 * `users.write` plus written to the audit trail with the reviewer's id — so money
 * can never be granted anonymously.
 */
export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'users.write');
    const body = schema.parse(await readJson(req));

    const order = await prisma.paymentOrder.findUnique({
      where: { id: body.orderId },
      include: { user: { select: { id: true, username: true, telegramId: true } } }
    });
    if (!order) throw new ApiError(404, 'الطلب غير موجود', 'NOT_FOUND');
    if (order.status === 'PAID' || order.status === 'REJECTED') {
      throw new ApiError(409, 'الطلب تمت معالجته بالفعل', 'ALREADY_HANDLED');
    }

    if (body.action === 'reject') {
      await prisma.paymentOrder.update({
        where: { id: order.id },
        data: { status: 'REJECTED', reviewedBy: actor.id, reviewedAt: new Date(), note: body.note ?? order.note }
      });
      await audit({
        actorId: actor.id,
        action: 'PAYOUT_REVIEW',
        targetType: 'payment_order',
        targetId: order.id,
        metadata: { decision: 'rejected', tier: order.tier, amountCents: order.amountCents }
      });
      if (order.user.telegramId) {
        await sendTelegramMessage(
          order.user.telegramId,
          `❌ <b>تم رفض طلب الدفع</b>\n\n${body.note ? `السبب: ${body.note}` : 'المرجع غير صحيح أو المبلغ لم يصل.'}\nلو المبلغ اتحوّل فعلًا، كلّم الدعم.`,
          { markdown: true }
        ).catch(() => null);
      }
      return ok({ orderId: order.id, status: 'REJECTED' });
    }

    // Approve: money confirmed, so grant the time.
    const sub = await activateSubscription({
      userId: order.userId,
      tier: order.tier === 'ELITE' ? 'ELITE' : 'PRO',
      months: order.months,
      priceCents: order.amountCents,
      currency: order.currency,
      orderId: order.id
    });

    await prisma.paymentOrder.update({
      where: { id: order.id },
      data: { status: 'PAID', reviewedBy: actor.id, reviewedAt: new Date() }
    });

    await audit({
      actorId: actor.id,
      action: 'PAYOUT_REVIEW',
      targetType: 'payment_order',
      targetId: order.id,
      metadata: {
        decision: 'approved',
        tier: order.tier,
        amountCents: order.amountCents,
        subscriptionId: sub.id,
        endsAt: sub.endsAt.toISOString()
      }
    });

    const plan = planFor(sub.tier);
    if (order.user.telegramId) {
      await sendTelegramMessage(
        order.user.telegramId,
        [
          `${plan?.badge ?? '⭐'} <b>تم تفعيل اشتراكك!</b>`,
          '',
          `الباقة: <b>${plan?.name ?? sub.tier}</b>`,
          `صالح حتى: <b>${sub.endsAt.toISOString().slice(0, 10)}</b>`,
          '',
          `نقاطك بقت ×${plan?.pointsMultiplier ?? 1} من الآن 🚀`
        ].join('\n'),
        { markdown: true }
      ).catch(() => null);
    }

    return ok({ orderId: order.id, status: 'PAID', subscription: { id: sub.id, tier: sub.tier, endsAt: sub.endsAt } });
  } catch (e) {
    return handleError(e);
  }
}
