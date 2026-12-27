import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { getSettings } from '@/lib/settings';
import { playInstant, type CasinoGameKind } from '@/lib/casino';
import { creditReferralOnActivity } from '@/lib/referral';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  game: z.enum([
    'SLOTS',
    'ROULETTE',
    'DICE',
    'CRASH',
    'PLINKO',
    'AMERICAN_ROULETTE',
    'MINES',
    'WHEEL',
    'KENO',
    'BACCARAT',
    'SICBO',
    'NUMBER_CHALLENGE',
    'DICE_ARENA',
    'TEXAS_HOLDEM',
    'OLYMPUS',
    'CRYSTAL',
    'DRAGON_TIGER',
    'LIMBO',
    'COIN_FLIP',
    'ANDAR_BAHAR',
    'TEEN_PATTI',
    'SCRATCH',
    'COLOR_PREDICTION',
    'AVIATOR'
  ]),
  bet: z.number().int(),
  params: z.record(z.unknown()).optional(),
  /** One id per bet attempt; a retry reuses it so the stake cannot be taken twice. */
  requestId: z.string().min(8).max(64).optional()
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const settings = await getSettings();
    if (!settings.gamesEnabled) throw new ApiError(403, 'قسم الألعاب متوقف حاليًا', 'GAMES_DISABLED');
    await checkRateLimit(`casino-bet:${user.id}`, 240, 3600);

    const body = schema.parse(await readJson(req));
    if (body.game === 'CRASH') throw new ApiError(410, 'لعبة كراش تستخدم واجهة الجولة المباشرة الآن', 'USE_LIVE_CRASH');

    const result = await playInstant({
      userId: user.id,
      game: body.game as CasinoGameKind,
      bet: body.bet,
      params: body.params ?? {},
      requestId: body.requestId ?? req.headers.get('idempotency-key') ?? undefined
    });
    // An invite pays once the invited account has played on three separate days.
    // A settled round is the evidence, so the check runs here, after the settle,
    // and a failure never costs the player his round.
    await creditReferralOnActivity(user.id).catch(() => null);
    return ok(result);
  } catch (e) {
    return handleError(e);
  }
}
