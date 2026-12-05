import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, fail, handleError, readJson, clientIp } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import { notificationsFromUser } from '@/lib/account-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SELECT = {
  dailyReminder: true,
  notifyPush: true,
  notifyTelegram: true,
  notifyCommunity: true,
  notifyRewards: true
} as const;

const schema = z.object({
  dailyReminder: z.boolean().optional(),
  push: z.boolean().optional(),
  telegram: z.boolean().optional(),
  community: z.boolean().optional(),
  rewards: z.boolean().optional()
});

/** Which notifications reach me, and through which channel. */
export async function GET() {
  try {
    const me = await requireUser();
    return ok({ notifications: notificationsFromUser(me) });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const me = await requireUser();
    await checkRateLimit(`account-notifications:${me.id}`, 40, 3600);
    const body = schema.parse(await readJson(req));
    const data: Record<string, boolean> = {};
    if (body.dailyReminder !== undefined) data.dailyReminder = body.dailyReminder;
    if (body.push !== undefined) data.notifyPush = body.push;
    if (body.telegram !== undefined) data.notifyTelegram = body.telegram;
    if (body.community !== undefined) data.notifyCommunity = body.community;
    if (body.rewards !== undefined) data.notifyRewards = body.rewards;
    if (Object.keys(data).length === 0) return fail(400, 'مفيش تغيير مطلوب', 'EMPTY_PATCH');
    const updated = await prisma.user.update({ where: { id: me.id }, data, select: SELECT });
    await audit({ actorId: me.id, action: 'SETTINGS_UPDATE', targetType: 'notifications', metadata: body, ip: clientIp(req) });
    return ok({ notifications: notificationsFromUser(updated) });
  } catch (e) {
    return handleError(e);
  }
}
