import { z } from 'zod';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireClubAccount } from '@/lib/club/auth';
import { playClubRound } from '@/lib/club/play';
import { findClubGameByKey } from '@/lib/club/catalog';
import { parseRouletteBet } from '@/lib/club/bets';
import { CLUB_MONEY } from '@/lib/club/money';
import { clubLiveMode } from '@/lib/club/compliance';
import { floats, newClientSeed, newServerSeed, playOneShot } from '@/lib/club/games';
import { prisma } from '@/lib/db';
import type { ClubGameKey } from '@prisma/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  // Every one-shot game the engine settles. Blackjack is not here on purpose:
  // it has its own multi-step routes. This list drifting out of step with the
  // engine is what made slots, limbo, tower, hi-lo, craps and poker answer
  // "Invalid input" on a valid stake.
  game: z.enum([
    'ROULETTE',
    'BACCARAT',
    'CRASH',
    'DICE',
    'MINES',
    'PLINKO',
    'WHEEL',
    'DRAGON_TIGER',
    'SIC_BO',
    'LIMBO',
    'TOWER',
    'HILO',
    'CRAPS',
    'POKER',
    'SLOTS',
    // Accepted only so the answer is the specific "use the blackjack endpoint"
    // rather than a generic enum error.
    'BLACKJACK'
  ]),
  stake: z.number().int().positive(),
  params: z.record(z.unknown()).optional(),
  requestId: z.string().min(8).max(64),
  demo: z.boolean().optional()
});

export async function POST(req: Request) {
  try {
    const body = schema.parse(await readJson(req));
    const game = body.game as ClubGameKey;
    const meta = findClubGameByKey(game);
    if (!meta) throw new ApiError(404, 'اللعبة غير موجودة / Game not found', 'GAME_NOT_FOUND');

    const setting = await prisma.clubGameSetting.findUnique({ where: { slug: meta.slug } });
    if (setting && !setting.enabled) throw new ApiError(403, 'اللعبة معطّلة حاليًا / Game disabled', 'GAME_DISABLED');
    const minBet = setting?.minBet ?? CLUB_MONEY.MIN_BET;
    const maxBet = setting?.maxBet ?? CLUB_MONEY.MAX_BET;
    if (body.stake < minBet || body.stake > maxBet) {
      throw new ApiError(422, 'الرهان خارج الحدود / Stake outside limits', 'BAD_STAKE', { minBet, maxBet });
    }

    // The engine pays nothing for a bet type it does not recognise instead of
    // failing, so a typo would quietly cost the player a stake. Refuse it here,
    // before a round exists, against the same table the betting cloth renders.
    if (game === 'ROULETTE' && !parseRouletteBet(body.params ?? {})) {
      throw new ApiError(400, 'نوع الرهان غير صالح / Invalid roulette bet', 'INVALID_ROULETTE_BET');
    }

    // Demo is deliberately a separate code path: no wallet, no ledger, no round row.
    if (body.demo) {
      if (setting && !setting.demoEnabled) throw new ApiError(403, 'الوضع التجريبي معطّل / Demo disabled', 'DEMO_DISABLED');
      await checkRateLimit(`club-demo:${req.headers.get('x-forwarded-for') || 'local'}`, 120, 3600);
      const serverSeed = newServerSeed();
      const clientSeed = newClientSeed();
      const f = floats(serverSeed, clientSeed, 1, 64);
      const result = playOneShot(game, f, body.stake, body.params ?? {});
      return ok({
        demo: true,
        result,
        seed: { serverSeedHash: null, clientSeed, nonce: 1 },
        notice: 'Demo result. No Club balance was used.'
      });
    }

    const account = await requireClubAccount();
    await checkRateLimit(`club-play:${account.id}`, 360, 3600);
    const out = await playClubRound({
      account,
      game,
      stake: body.stake,
      params: body.params ?? {},
      requestId: body.requestId
    });
    return ok({
      demo: false,
      live: clubLiveMode(),
      replay: out.replay,
      round: out.round
    });
  } catch (e) {
    return handleError(e);
  }
}
