import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, ApiError, clientIp } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { runRule } from '@/lib/autopilot';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const runSchema = z.object({ id: z.string().min(1) });

/** Fire a single rule immediately, ignoring its schedule and quiet hours. */
export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');

    const { id } = runSchema.parse(await readJson(req));
    const result = await runRule(id, 'manual');
    if (!result) throw new ApiError(404, 'القاعدة غير موجودة أو غير قابلة للتشغيل', 'NOT_RUNNABLE');

    await audit({
      actorId: actor.id,
      action: 'AUTOPILOT_RUN',
      targetType: 'AutoPilot',
      targetId: id,
      metadata: { delivered: result.delivered },
      ip: clientIp(req)
    });

    return ok({ log: result.log, delivered: result.delivered, audience: result.audience.ids.length });
  } catch (e) {
    return handleError(e);
  }
}
