import { requireUser } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { achievementCatalog } from '@/lib/achievement-center';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The catalog is per-member (progress included), so it needs a signed-in member. */
export async function GET() {
  try {
    const user = await requireUser();
    return ok(await achievementCatalog(user.id));
  } catch (e) {
    return handleError(e);
  }
}
