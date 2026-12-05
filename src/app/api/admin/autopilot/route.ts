import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, ApiError, clientIp } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { resolveAudience, getChannelId } from '@/lib/autopilot';
import { EVENT_KINDS, evaluateTrigger } from '@/lib/autopilot-events';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ruleSchema = z.object({
  name: z.string().min(2).max(80),
  kind: z.enum(['VIDEO', 'OFFER', 'TIP', 'MILESTONE', 'ANNOUNCE']).default('VIDEO'),
  status: z.enum(['ACTIVE', 'PAUSED']).default('ACTIVE'),
  audience: z.enum(['EVERYONE', 'CREATORS', 'STAFF']).default('EVERYONE'),
  minFollowers: z.number().int().min(0).max(10_000_000).default(1000),
  includeAdmins: z.boolean().default(true),
  activeWithinDays: z.number().int().min(0).max(365).default(0),
  toChannel: z.boolean().default(true),
  toInApp: z.boolean().default(true),
  toPush: z.boolean().default(false),
  toTelegramDm: z.boolean().default(false),
  everyHours: z.number().int().min(1).max(168).default(6),
  maxPerDay: z.number().int().min(1).max(48).default(6),
  quietStart: z.number().int().min(0).max(23).default(23),
  quietEnd: z.number().int().min(0).max(23).default(8),
  headline: z.string().max(120).nullish(),
  message: z.string().max(2000).nullish(),
  tone: z.string().max(40).default('energetic'),
  ctaText: z.string().max(60).default('افتح المنصة الآن'),
  ctaLink: z.string().max(300).default('/'),
  // ---- event trigger: NULL means the rule runs on its time cadence only ----
  triggerEvent: z.enum(EVENT_KINDS).nullish(),
  triggerThreshold: z.number().int().min(1).max(1000).default(1),
  triggerWindowHours: z.number().int().min(1).max(720).default(24),
  triggerOnce: z.boolean().default(true)
});

const patchSchema = ruleSchema.partial().extend({
  id: z.string().min(1)
});

/** List every rule with a live preview of how many people it would reach. */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');

    const [rules, logs, channelId] = await Promise.all([
      prisma.autoPilot.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.autoPilotLog.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
      getChannelId()
    ]);

    // One audience estimate per distinct targeting combo (usually 1-3 combos).
    const cache = new Map<string, number>();
    const enriched = [];
    for (const rule of rules) {
      const key = `${rule.minFollowers}:${rule.includeAdmins}:${rule.activeWithinDays}`;
      let reach = cache.get(key);
      if (reach === undefined) {
        const audience = await resolveAudience(rule);
        reach = audience.ids.length;
        cache.set(key, reach);
      }
      const trigger = rule.triggerEvent ? await evaluateTrigger(rule) : null;
      enriched.push({ ...rule, reach, trigger });
    }

    return ok({ rules: enriched, logs, channelId });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');

    const body = ruleSchema.parse(await readJson(req));
    const rule = await prisma.autoPilot.create({
      data: { ...body, nextRunAt: new Date() }
    });

    await audit({
      actorId: actor.id,
      action: 'AUTOPILOT_CREATE',
      targetType: 'AutoPilot',
      targetId: rule.id,
      metadata: {
        name: rule.name,
        kind: rule.kind,
        minFollowers: rule.minFollowers,
        triggerEvent: rule.triggerEvent
      },
      ip: clientIp(req)
    });

    return ok({ rule }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');

    const { id, ...patch } = patchSchema.parse(await readJson(req));
    const existing = await prisma.autoPilot.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'القاعدة غير موجودة', 'NOT_FOUND');

    // Re-arm the schedule whenever a paused rule is switched back on, and
    // clear a spent once-only trigger whenever the trigger itself changes.
    const reArm = patch.status === 'ACTIVE' && existing.status !== 'ACTIVE';
    const retrigger =
      patch.triggerEvent !== undefined && patch.triggerEvent !== existing.triggerEvent;
    const rule = await prisma.autoPilot.update({
      where: { id },
      data: {
        ...patch,
        ...(reArm || retrigger ? { nextRunAt: new Date() } : {}),
        ...(retrigger ? { triggerFiredAt: null, triggerLastCount: null } : {})
      }
    });

    await audit({
      actorId: actor.id,
      action: 'AUTOPILOT_UPDATE',
      targetType: 'AutoPilot',
      targetId: rule.id,
      metadata: { patch },
      ip: clientIp(req)
    });

    return ok({ rule });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');

    const id = new URL(req.url).searchParams.get('id');
    if (!id) throw new ApiError(422, 'معرّف القاعدة مطلوب', 'MISSING_ID');

    await prisma.autoPilot.delete({ where: { id } }).catch(() => {
      throw new ApiError(404, 'القاعدة غير موجودة', 'NOT_FOUND');
    });

    await audit({
      actorId: actor.id,
      action: 'AUTOPILOT_DELETE',
      targetType: 'AutoPilot',
      targetId: id,
      ip: clientIp(req)
    });

    return ok({ deleted: id });
  } catch (e) {
    return handleError(e);
  }
}
