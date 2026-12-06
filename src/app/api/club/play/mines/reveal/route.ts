import { z } from 'zod';
import { handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireClubAccount } from '@/lib/club/auth';
import { revealClubMinesCell } from '@/lib/club/play';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  roundId: z.string().min(8).max(64),
  cell: z.number().int().min(0).max(24)
});

/** One tap, one cell. A mine ends the round, a safe cell raises the multiplier. */
export async function POST(req: Request) {
  try {
    const account = await requireClubAccount();
    await checkRateLimit(`club-mines-reveal:${account.id}`, 600, 3600);
    const body = schema.parse(await readJson(req));
    const out = await revealClubMinesCell({ account, roundId: body.roundId, cell: body.cell });
    return ok({ hitMine: out.hitMine, round: out.round });
  } catch (e) {
    return handleError(e);
  }
}
