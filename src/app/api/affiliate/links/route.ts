import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { ensureAffiliateLink } from '@/lib/affiliate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ productSlug: z.string().trim().min(1).max(60) });

/** Returns the caller's link for a product, creating it the first time. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`affiliate-link:${user.id}`, 30, 60 * 60);
    const body = schema.parse(await readJson(req));
    const link = await ensureAffiliateLink(user.id, user.username, body.productSlug);
    return ok({ code: link.code, path: `/r/a/${link.code}` }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
