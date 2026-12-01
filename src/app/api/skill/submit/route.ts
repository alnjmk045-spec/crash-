import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { submitRun } from '@/lib/skill';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  token: z.string().min(8),
  payload: z.record(z.unknown()).default({})
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`skill-submit:${user.id}`, 60, 3600);
    const body = schema.parse(await readJson(req));
    return ok(await submitRun(user.id, body.token, body.payload));
  } catch (e) {
    return handleError(e);
  }
}
