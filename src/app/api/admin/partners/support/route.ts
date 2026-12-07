import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { setSupportStatus, supportBoard, SUPPORT_CATEGORIES, SUPPORT_STATUSES } from '@/lib/partner/support';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Every partner request with its state and owner. */
export async function GET() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'partners.read');
    return ok({
      requests: await supportBoard(),
      categories: SUPPORT_CATEGORIES,
      statuses: SUPPORT_STATUSES
    });
  } catch (e) {
    return handleError(e);
  }
}

const patchSchema = z.object({ partnerId: z.string().min(1), status: z.string().min(1) });

/** Moving a request along also claims it for the staff member who moved it. */
export async function PATCH(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'partners.manage');
    const body = patchSchema.parse(await readJson(req));
    return ok(await setSupportStatus({ partnerId: body.partnerId, status: body.status, actorId: actor.id }));
  } catch (e) {
    return handleError(e);
  }
}
