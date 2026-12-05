import { z } from 'zod';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { gameSecret, ownLiveSession } from '../_session';
import { pressReaction } from '@/lib/games/server-state';

export const runtime = 'nodejs';
const body = z.object({
  token: z.string(),
  round: z.number().int().min(0).max(9),
  goAt: z.number().int(),
  sig: z.string().min(10).max(100)
});

/** Reaction: time the press with the server clock and sign the result. */
export async function POST(req: Request, { params }: { params: { slug: string } }) {
  try {
    const b = body.parse(await readJson(req));
    const { user, session } = await ownLiveSession(b.token, params.slug, 'REACTION');
    await checkRateLimit(`game-press:${user.id}`, 300, 3600);
    const r = pressReaction(gameSecret(), session.token, b, Date.now());
    if (!r.ok) throw new ApiError(422, 'ضغطة غير صالحة', r.code);
    return ok({ round: r.round, goAt: r.goAt, ms: r.ms, sig: r.sig });
  } catch (e) {
    return handleError(e);
  }
}
