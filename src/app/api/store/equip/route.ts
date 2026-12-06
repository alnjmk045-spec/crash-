import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { equipItem } from '@/lib/store-points';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ code: z.string().trim().min(1).max(60) });

/** Equips an owned frame or avatar. VIP passes activate on purchase, not here. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = schema.parse(await readJson(req));
    const result = await equipItem(user.id, body.code);
    return ok(result);
  } catch (e) {
    return handleError(e);
  }
}
