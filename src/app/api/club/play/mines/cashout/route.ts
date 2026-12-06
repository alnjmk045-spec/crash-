import { z } from 'zod';
import { handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireClubAccount } from '@/lib/club/auth';
import { cashOutClubMines } from '@/lib/club/play';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ roundId: z.string().min(8).max(64) });

/** Takes the board at the multiplier the open cells are worth. */
export async function POST(req: Request) {
  try {
    const account = await requireClubAccount();
    await checkRateLimit(`club-mines-cashout:${account.id}`, 240, 3600);
    const body = schema.parse(await readJson(req));
    const out = await cashOutClubMines({ account, roundId: body.roundId });
    return ok({ replay: out.replay, round: out.round });
  } catch (e) {
    return handleError(e);
  }
}
