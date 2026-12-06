import { z } from 'zod';
import { handleError, ok, readJson } from '@/lib/http';
import { requireClubAccount } from '@/lib/club/auth';
import { cashOutClubCrash } from '@/lib/club/play';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  roundId: z.string().min(8).max(64)
});

export async function POST(req: Request) {
  try {
    const account = await requireClubAccount();
    const body = schema.parse(await readJson(req));
    const out = await cashOutClubCrash({ account, roundId: body.roundId });
    return ok({ replay: out.replay, round: out.round });
  } catch (e) {
    return handleError(e);
  }
}
