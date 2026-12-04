import { getCurrentUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { currentContest, contestView } from '@/lib/contest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    const contest = await currentContest();
    if (!contest) return ok({ contest: null });
    return ok({ contest: await contestView(contest, me?.id ?? null) });
  } catch (e) {
    return handleError(e);
  }
}
