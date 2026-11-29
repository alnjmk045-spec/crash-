import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { getSettings } from '@/lib/settings';
import { dealBlackjackRound, blackjackTurn, abandonBlackjack } from '@/lib/casino';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  action: z.enum(['deal', 'hit', 'stand', 'double', 'abandon']),
  bet: z.number().int().optional(),
  betId: z.string().optional()
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const settings = await getSettings();
    if (!settings.gamesEnabled) throw new ApiError(403, 'قسم الألعاب متوقف حاليًا', 'GAMES_DISABLED');
    await checkRateLimit(`casino-bj:${user.id}`, 400, 3600);

    const body = schema.parse(await readJson(req));

    if (body.action === 'deal') {
      if (!body.bet) throw new ApiError(422, 'حدد قيمة الرهان', 'BET_REQUIRED');
      return ok(sanitize(await dealBlackjackRound(user.id, body.bet)));
    }
    if (!body.betId) throw new ApiError(422, 'معرّف الجولة مطلوب', 'BET_ID_REQUIRED');
    if (body.action === 'abandon') {
      return ok(await abandonBlackjack(user.id, body.betId));
    }
    return ok(sanitize(await blackjackTurn(user.id, body.betId, body.action)));
  } catch (e) {
    return handleError(e);
  }
}

/** Never leak the dealer's hole card or the remaining shoe to the client. */
function sanitize<T extends { state?: { dealer: unknown[]; shoe?: unknown; cursor?: number } | null; done?: boolean }>(res: T): T {
  if (!res.state) return res;
  const st = res.state;
  return {
    ...res,
    state: {
      ...st,
      shoe: undefined,
      cursor: undefined,
      dealer: res.done ? st.dealer : st.dealer.slice(0, 1)
    }
  } as T;
}
