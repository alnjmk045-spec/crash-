import { requireUser } from '@/lib/auth';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { getSettings } from '@/lib/settings';
import { startCrashRound } from '@/lib/casino/crash-live';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  bet: z.number().int(),
  requestId: z.string().min(8).max(64)
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const settings = await getSettings();
    if (!settings.casinoEnabled || !settings.gamesEnabled) throw new ApiError(403, 'الكازينو متوقف حاليًا', 'CASINO_DISABLED');
    await checkRateLimit(`casino-crash-start:${user.id}`, 30, 60);
    const body = schema.parse(await readJson(req));
    return ok(await startCrashRound(user.id, body.bet, body.requestId));
  } catch (error) {
    return handleError(error);
  }
}
