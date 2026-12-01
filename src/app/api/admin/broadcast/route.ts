import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, ApiError, clientIp } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { pushToUsers } from '@/lib/push';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const broadcastSchema = z.object({
  title: z.string().min(2).max(90),
  body: z.string().max(300).optional(),
  /** same-site path (/shorts) or https URL */
  link: z
    .string()
    .max(300)
    .refine((v) => v === '' || v.startsWith('/') && !v.startsWith('//') || /^https:\/\//.test(v), 'الرابط لازم يبدأ بـ / أو https://')
    .optional(),
  /** optional image for the push notification (https URL) */
  image: z
    .string()
    .max(500)
    .refine((v) => v === '' || /^https:\/\//.test(v), 'رابط الصورة لازم يبدأ بـ https://')
    .optional(),
  /** all | creators | advertisers | active | staff */
  segment: z.enum(['all', 'creators', 'advertisers', 'active', 'staff']).default('all'),
  /** also create an in-app notification row (default true) */
  inApp: z.boolean().default(true),
  /** also send a browser push (default true) */
  push: z.boolean().default(true),
  /** optional user ids to target instead of a segment */
  userIds: z.array(z.string()).max(500).optional()
});

async function resolveAudience(segment: string, userIds?: string[]) {
  if (userIds && userIds.length > 0) return userIds;

  switch (segment) {
    case 'creators': {
      const rows = await prisma.user.findMany({
        where: { status: 'ACTIVE', profile: { isCreator: true } },
        select: { id: true }
      });
      return rows.map((r) => r.id);
    }
    case 'advertisers': {
      const rows = await prisma.user.findMany({
        where: { status: 'ACTIVE', advertiser: { isNot: null } },
        select: { id: true }
      });
      return rows.map((r) => r.id);
    }
    case 'active': {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const rows = await prisma.user.findMany({
        where: { status: 'ACTIVE', lastLoginAt: { gte: since } },
        select: { id: true }
      });
      return rows.map((r) => r.id);
    }
    case 'staff': {
      const rows = await prisma.user.findMany({
        where: { status: 'ACTIVE', OR: [{ isRoot: true }, { role: 'STAFF' }] },
        select: { id: true }
      });
      return rows.map((r) => r.id);
    }
    default: {
      const rows = await prisma.user.findMany({ where: { status: 'ACTIVE' }, select: { id: true } });
      return rows.map((r) => r.id);
    }
  }
}

export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const [total, creators, advertisers, staff, devices] = await Promise.all([
      prisma.user.count({ where: { status: 'ACTIVE' } }),
      prisma.profile.count({ where: { isCreator: true } }),
      prisma.advertiser.count(),
      prisma.user.count({ where: { OR: [{ isRoot: true }, { role: 'STAFF' }] } }),
      prisma.pushSubscription.count()
    ]);
    return ok({ audience: { total, creators, advertisers, staff }, devices });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');

    const body = broadcastSchema.parse(await readJson(req));
    if (!body.inApp && !body.push) {
      throw new ApiError(422, 'اختر إشعارًا داخليًا أو دفعًا أو كليهما', 'NOTHING_TO_DO');
    }

    const userIds = await resolveAudience(body.segment, body.userIds);
    if (userIds.length === 0) throw new ApiError(422, 'لا يوجد مستخدمون في هذه الفئة', 'EMPTY_AUDIENCE');

    let created = 0;
    if (body.inApp) {
      const CHUNK = 500;
      for (let i = 0; i < userIds.length; i += CHUNK) {
        const slice = userIds.slice(i, i + CHUNK);
        const res = await prisma.notification.createMany({
          data: slice.map((userId) => ({
            userId,
            type: 'SYSTEM' as const,
            title: body.title,
            body: body.body,
            link: body.link
          }))
        });
        created += res.count;
      }
    }

    let push = { sent: 0, failed: 0 };
    if (body.push) {
      push = await pushToUsers(userIds, {
        title: body.title,
        body: body.body,
        url: body.link || '/notifications',
        image: body.image || undefined,
        tag: 'broadcast'
      });
    }

    await audit({
      actorId: actor.id,
      action: 'BROADCAST_SEND',
      targetType: 'Notification',
      targetId: body.segment,
      metadata: { title: body.title, audience: userIds.length, inApp: created, push },
      ip: clientIp(req)
    });

    return ok({ audience: userIds.length, inApp: created, push });
  } catch (e) {
    return handleError(e);
  }
}
