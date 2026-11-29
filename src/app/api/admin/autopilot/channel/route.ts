import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, clientIp } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { getChannelId, setChannelId } from '@/lib/autopilot';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ channelId: z.string().max(120) });

/** Read / set the Telegram channel the AutoPilot posts into. */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const channelId = await getChannelId();
    return ok({ channelId });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const { channelId } = schema.parse(await readJson(req));
    await setChannelId(channelId.trim(), actor.id);

    await audit({
      actorId: actor.id,
      action: 'AUTOPILOT_CHANNEL_SET',
      targetType: 'Setting',
      targetId: 'telegram.channel.id',
      metadata: { channelId: channelId.trim() },
      ip: clientIp(req)
    });

    return ok({ channelId: await getChannelId() });
  } catch (e) {
    return handleError(e);
  }
}

/** Expose recent logs for the dashboard without a second round-trip. */
export async function PATCH() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const logs = await prisma.autoPilotLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 });
    return ok({ logs });
  } catch (e) {
    return handleError(e);
  }
}
