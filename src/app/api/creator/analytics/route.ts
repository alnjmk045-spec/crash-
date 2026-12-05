import { requireUser } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { creatorAnalytics } from '@/lib/creator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Creator analytics for the signed-in member's own channel. */
export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const days = Math.min(Math.max(Number(new URL(req.url).searchParams.get('days') || 30), 7), 90);
    return ok(await creatorAnalytics(user.id, days));
  } catch (e) {
    return handleError(e);
  }
}
