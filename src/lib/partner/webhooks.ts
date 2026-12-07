import { prisma } from '@/lib/db';
import { deliverWebhook, openSecret, type PartnerWebhookEvent } from './api-keys';

/**
 * Sends one event to every active endpoint the partner registered for it.
 * A partner endpoint is outside our control, so a failure is recorded on the
 * webhook row and never thrown back into the desk action that triggered it.
 */
export async function dispatchPartnerEvent(
  partnerId: string,
  event: PartnerWebhookEvent,
  payload: unknown
): Promise<{ sent: number; failed: number }> {
  const hooks = await prisma.partnerWebhook
    .findMany({
      where: { partnerId, active: true, events: { has: event } },
      select: { id: true, url: true, secretEnc: true }
    })
    .catch(() => []);

  if (hooks.length === 0) return { sent: 0, failed: 0 };

  let sent = 0;
  let failed = 0;
  await Promise.all(
    hooks.map(async (hook) => {
      const secret = openSecret(hook.secretEnc);
      if (!secret) {
        failed++;
        return;
      }
      const result = await deliverWebhook({ url: hook.url, secret, event, payload });
      await prisma.partnerWebhook
        .update({
          where: { id: hook.id },
          data: result.ok
            ? { lastDeliveryAt: new Date(), failureCount: 0 }
            : { lastDeliveryAt: new Date(), failureCount: { increment: 1 } }
        })
        .catch(() => null);
      if (result.ok) sent++;
      else failed++;
    })
  );
  return { sent, failed };
}

/** Fire and forget: the desk action returns whether or not a partner answered. */
export function notifyPartner(partnerId: string, event: PartnerWebhookEvent, payload: unknown): void {
  void dispatchPartnerEvent(partnerId, event, payload).catch(() => null);
}
