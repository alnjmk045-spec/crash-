import { z } from 'zod';
import { handleError, ok, readJson } from '@/lib/http';
import { requireClubAccount } from '@/lib/club/auth';
import { actClubBlackjack } from '@/lib/club/play';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  roundId: z.string().min(8).max(64),
  action: z.enum(['hit', 'stand', 'double'])
});

export async function POST(req: Request) {
  try {
    const account = await requireClubAccount();
    const body = schema.parse(await readJson(req));
    const out = await actClubBlackjack({ account, roundId: body.roundId, action: body.action });
    return ok({ replay: out.replay, round: out.round });
  } catch (e) {
    return handleError(e);
  }
}
