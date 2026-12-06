import { z } from 'zod';
import { handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireClubAccount } from '@/lib/club/auth';
import { getClubCrashRound, startClubCrash } from '@/lib/club/play';
import { clubLiveMode } from '@/lib/club/compliance';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  stake: z.number().int().positive(),
  requestId: z.string().min(8).max(64)
});

export async function POST(req: Request) {
  try {
    const account = await requireClubAccount();
    await checkRateLimit(`club-crash-start:${account.id}`, 240, 3600);
    const body = schema.parse(await readJson(req));
    const out = await startClubCrash({ account, stake: body.stake, requestId: body.requestId });
    // No crash point here: the round is still running.
    return ok({ live: clubLiveMode(), replay: out.replay, round: out.round });
  } catch (e) {
    return handleError(e);
  }
}

export async function GET(req: Request) {
  try {
    const account = await requireClubAccount();
    const roundId = new URL(req.url).searchParams.get('roundId') ?? '';
    if (roundId.length < 8) return ok({ round: null });
    const round = await getClubCrashRound(account.id, roundId);
    return ok({ round });
  } catch (e) {
    return handleError(e);
  }
}
