import { ok, handleError, readJson } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { settleRedemption } from '@/lib/offerwall';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  id: z.string().min(1),
  action: z.enum(['APPLIED', 'CANCELED'])
});

/** Staff closes a pending VIP redemption: granted, or canceled with a refund. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await requirePermission(user, 'earnings.review');
    const body = schema.parse(await readJson(req));
    const redemption = await settleRedemption(body.id, body.action, user.id);
    return ok({ redemption: { id: redemption.id, status: redemption.status } });
  } catch (e) {
    return handleError(e);
  }
}
