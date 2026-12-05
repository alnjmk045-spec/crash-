import { z } from 'zod';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { gameSecret, ownLiveSession } from '../_session';
import { memoryDeck, memoryPairs } from '@/lib/games/server-state';

export const runtime = 'nodejs';
const body = z.object({ token: z.string() });

/**
 * Memory: the deck for this session, sent once at round start so flips are
 * instant in the browser. The score does not depend on the browser knowing the
 * deck honestly: the server replays the flip log against the same deck.
 */
export async function POST(req: Request, { params }: { params: { slug: string } }) {
  try {
    const b = body.parse(await readJson(req));
    const { user, session } = await ownLiveSession(b.token, params.slug, 'MEMORY');
    await checkRateLimit(`game-deck:${user.id}`, 60, 3600);
    const pairs = memoryPairs(session.game.config as { pairs?: number });
    return ok({ deck: memoryDeck(gameSecret(), session.token, pairs) });
  } catch (e) {
    return handleError(e);
  }
}
