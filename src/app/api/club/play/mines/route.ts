import { z } from 'zod';
import { handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireClubAccount } from '@/lib/club/auth';
import { getClubMinesRound, startClubMines } from '@/lib/club/play';
import { clubLiveMode } from '@/lib/club/compliance';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  stake: z.number().int().positive(),
  mines: z.number().int().min(1).max(24).default(3),
  requestId: z.string().min(8).max(64)
});

/** Opens a board: the stake is held and the mines are placed. */
export async function POST(req: Request) {
  try {
    const account = await requireClubAccount();
    await checkRateLimit(`club-mines-start:${account.id}`, 240, 3600);
    const body = schema.parse(await readJson(req));
    const out = await startClubMines({
      account,
      stake: body.stake,
      mines: body.mines,
      requestId: body.requestId
    });
    // No mine positions here: the board is still open.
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
    const round = await getClubMinesRound(account.id, roundId);
    return ok({ round });
  } catch (e) {
    return handleError(e);
  }
}
