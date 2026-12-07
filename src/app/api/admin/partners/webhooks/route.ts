import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, fail, handleError, readJson, clientIp } from '@/lib/http';
import { audit } from '@/lib/audit';
import { hashIp } from '@/lib/antifraud';
import {
  PARTNER_WEBHOOK_EVENTS,
  cleanEvents,
  newWebhookSecret,
  sealSecret,
  webhookUrlProblem
} from '@/lib/partner/api-keys';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  partnerId: z.string().min(1),
  url: z.string().trim().min(8).max(500),
  events: z.array(z.string()).max(10)
});

const toggleSchema = z.object({ id: z.string().min(1), active: z.boolean() });
const deleteSchema = z.object({ id: z.string().min(1) });

/** Partner webhook endpoints. The signing secret is shown once, at creation. */
export async function GET() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'partners.read');

    const hooks = await prisma.partnerWebhook.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true,
        url: true,
        events: true,
        active: true,
        failureCount: true,
        lastDeliveryAt: true,
        createdAt: true,
        partner: { select: { id: true, code: true, user: { select: { username: true } } } }
      }
    });

    return ok({
      webhooks: hooks.map((h) => ({
        id: h.id,
        url: h.url,
        events: h.events,
        active: h.active,
        failureCount: h.failureCount,
        lastDeliveryAt: h.lastDeliveryAt,
        createdAt: h.createdAt,
        partnerId: h.partner.id,
        code: h.partner.code,
        username: h.partner.user.username
      })),
      events: PARTNER_WEBHOOK_EVENTS
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'partners.manage');
    const body = createSchema.parse(await readJson(req));

    const problem = webhookUrlProblem(body.url);
    if (problem) return fail(400, problem, 'BAD_URL');

    const partner = await prisma.partner.findUnique({
      where: { id: body.partnerId },
      select: { id: true, code: true, status: true }
    });
    if (!partner) return fail(404, 'الشريك غير موجود', 'NOT_FOUND');
    if (partner.status === 'SUSPENDED') return fail(409, 'الشريك موقوف، مفيش ويب هوك', 'SUSPENDED');

    const events = cleanEvents(body.events);
    if (events.length === 0) return fail(400, 'اختر حدث واحد على الأقل', 'NO_EVENTS');

    const secret = newWebhookSecret();
    const hook = await prisma.partnerWebhook.create({
      data: { partnerId: partner.id, url: body.url, secretEnc: sealSecret(secret), events }
    });

    await audit({
      actorId: actor.id,
      action: 'PARTNER_WEBHOOK_CREATE',
      targetType: 'PartnerWebhook',
      targetId: hook.id,
      metadata: { partnerId: partner.id, code: partner.code, events },
      ip: hashIp(clientIp(req))
    });

    return ok({
      webhook: { id: hook.id, url: hook.url, events: hook.events, active: hook.active, code: partner.code },
      secret,
      note: 'السر ده مش هيتعرض تاني، وهو اللي بيتحقق بيه من توقيع كل طلب.'
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'partners.manage');
    const body = toggleSchema.parse(await readJson(req));
    const hook = await prisma.partnerWebhook.findUnique({ where: { id: body.id }, select: { id: true } });
    if (!hook) return fail(404, 'الويب هوك غير موجود', 'NOT_FOUND');
    await prisma.partnerWebhook.update({ where: { id: hook.id }, data: { active: body.active } });
    return ok({ id: hook.id, active: body.active });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'partners.manage');
    const body = deleteSchema.parse(await readJson(req));
    const hook = await prisma.partnerWebhook.findUnique({
      where: { id: body.id },
      select: { id: true, partnerId: true }
    });
    if (!hook) return fail(404, 'الويب هوك غير موجود', 'NOT_FOUND');
    await prisma.partnerWebhook.delete({ where: { id: hook.id } });
    await audit({
      actorId: actor.id,
      action: 'PARTNER_WEBHOOK_DELETE',
      targetType: 'PartnerWebhook',
      targetId: hook.id,
      metadata: { partnerId: hook.partnerId },
      ip: hashIp(clientIp(req))
    });
    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}
