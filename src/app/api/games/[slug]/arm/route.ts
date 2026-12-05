import { z } from 'zod';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { gameSecret, ownLiveSession } from '../_session';
import { armReaction, reactionRounds } from '@/lib/games/server-state';
import { ApiError } from '@/lib/http';

export const runtime = 'nodejs';
const body = z.object({ token: z.string(), round: z.number().int().min(0).max(9) });

/** Reaction: the server picks the delay and stamps the moment the colour turns gold. */
export async function POST(req: Request, { params }: { params: { slug: string } }) {
  try {
    const b = body.parse(await readJson(req));
    const { user, session } = await ownLiveSession(b.token, params.slug, 'REACTION');
    await checkRateLimit(`game-arm:${user.id}`, 300, 3600);
    const rounds = reactionRounds(session.game.config as { rounds?: number });
    if (b.round >= rounds) throw new ApiError(422, 'جولة غير موجودة', 'BAD_ROUND');
    return ok(armReaction(gameSecret(), session.token, b.round, Date.now()));
  } catch (e) {
    return handleError(e);
  }
}
