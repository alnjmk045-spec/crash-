import { requireUser } from '@/lib/auth';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { cashOutCrashRound } from '@/lib/casino/crash-live';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ betId: z.string().min(1).max(64) });

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`casino-crash-cashout:${user.id}`, 120, 60);
    const body = schema.parse(await readJson(req));
    return ok(await cashOutCrashRound(user.id, body.betId));
  } catch (error) {
    return handleError(error);
  }
}
