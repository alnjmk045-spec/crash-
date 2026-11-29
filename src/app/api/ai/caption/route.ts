import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { loadPlatformContext, suggestCaption } from '@/lib/ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const schema = z.object({
  draft: z.string().max(600).optional(),
  kind: z.enum(['video', 'game', 'tips']).optional()
});

/**
 * Writes a publish-ready Arabic caption + hashtags for the upload form.
 * Signed-in only, rate limited, and it never touches the video file itself.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`ai-caption:${user.id}`, 30, 3600).catch(() => null);

    const body = schema.parse(await readJson(req));
    const ctx = await loadPlatformContext(user.id);
    const suggestion = await suggestCaption({ draft: body.draft ?? '', kind: body.kind, ctx });

    return ok(suggestion);
  } catch (e) {
    return handleError(e);
  }
}
