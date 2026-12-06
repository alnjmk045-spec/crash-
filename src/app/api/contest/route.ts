import { getCurrentUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { currentContest, contestView } from '@/lib/contest';
import { sponsorsFor, sponsorPoolFor } from '@/lib/competition-sponsors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    const contest = await currentContest();
    if (!contest) return ok({ contest: null });
    const view = await contestView(contest, me?.id ?? null);
    // Merchant sponsors ride the contest: their brand sits on the page and their
    // points are already in the prize pool. Points only, never EGP.
    const [sponsors, sponsorPool] = await Promise.all([
      sponsorsFor(contest.id).catch(() => []),
      sponsorPoolFor(contest.id).catch(() => 0)
    ]);
    return ok({
      contest: {
        ...view,
        sponsors: sponsors.map((s) => ({ brandName: s.brandName, brandUrl: s.brandUrl })),
        sponsorPool
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
