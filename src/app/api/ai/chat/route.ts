import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { ok, handleError, readJson, clientIp } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { aiConfigured, aiProviderLabel, askModel, fallbackAnswer, loadPlatformContext } from '@/lib/ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const schema = z.object({
  message: z.string().trim().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000)
      })
    )
    .max(12)
    .optional()
});

/**
 * The platform assistant. Answers are grounded in live database figures, so
 * the bot can never quote a stale or invented points threshold. When no model
 * key is configured the deterministic Arabic brain answers instead — the
 * endpoint never fails just because billing is off.
 */
export async function POST(req: Request) {
  try {
    const body = schema.parse(await readJson(req));
    const me = await getCurrentUser().catch(() => null);

    // Cheap abuse guard: 40 questions per hour per identity.
    await checkRateLimit(`ai:${me?.id ?? clientIp(req)}`, 40, 3600).catch(() => null);

    const ctx = await loadPlatformContext(me?.id);
    const answer = await askModel({ question: body.message, history: body.history, ctx });

    return ok({
      answer: answer ?? fallbackAnswer(body.message, ctx),
      // The UI shows a small "AI مباشر" badge only when a model is live.
      live: (await aiConfigured()) && Boolean(answer),
      provider: await aiProviderLabel(),
      viewer: ctx.viewer
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Small status probe used by the widget to pick its badge. */
export async function GET() {
  try {
    const ctx = await loadPlatformContext();
    return ok({
      live: await aiConfigured(),
      provider: await aiProviderLabel(),
      stats: { users: ctx.users, videos: ctx.videos, games: ctx.games }
    });
  } catch (e) {
    return handleError(e);
  }
}
