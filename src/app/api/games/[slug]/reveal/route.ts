import { z } from 'zod';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { gameSecret, ownLiveSession } from '../_session';
import { memoryDeck, memoryPairs } from '@/lib/games/server-state';

export const runtime = 'nodejs';
const body = z.object({ token: z.string(), index: z.number().int().min(0).max(63) });

/** Memory: show the pair id under one card. The deck is derived on the server and never sent whole. */
export async function POST(req: Request, { params }: { params: { slug: string } }) {
  try {
    const b = body.parse(await readJson(req));
    const { user, session } = await ownLiveSession(b.token, params.slug, 'MEMORY');
    await checkRateLimit(`game-reveal:${user.id}`, 600, 3600);
    const pairs = memoryPairs(session.game.config as { pairs?: number });
    const deck = memoryDeck(gameSecret(), session.token, pairs);
    if (b.index >= deck.length) throw new ApiError(422, 'بطاقة غير موجودة', 'BAD_INDEX');
    return ok({ index: b.index, pair: deck[b.index] });
  } catch (e) {
    return handleError(e);
  }
}
