import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok } from '@/lib/http';
import { togglePostLike } from '@/lib/community';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    await checkRateLimit(`community-like:${user.id}`, 120, 3600);
    return ok(await togglePostLike(params.id, user.id));
  } catch (e) {
    return handleError(e);
  }
}
