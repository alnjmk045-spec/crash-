import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { transfer, ensureAccounts } from '@/lib/wallet';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  from: z.enum(['PLAY', 'DEMO', 'REWARD']),
  to: z.enum(['PLAY', 'DEMO', 'REWARD']),
  amount: z.number().int().positive().max(100_000),
  note: z.string().max(200).optional(),
  idempotencyKey: z.string().max(80).optional()
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`wallet-transfer:${user.id}`, 30, 3600);
    await ensureAccounts(user.id);
    const body = schema.parse(await readJson(req));
    const result = await transfer({ userId: user.id, ...body });
    return ok(result);
  } catch (e) {
    return handleError(e);
  }
}
