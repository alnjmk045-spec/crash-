import { z } from 'zod';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  MAX_SPONSOR_POINTS,
  MAX_SPONSORS_PER_CONTEST,
  MIN_SPONSOR_POINTS,
  sponsorContest,
  sponsorPoolFor,
  sponsorsFor
} from '@/lib/competition-sponsors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  contestId: z.string().min(1),
  brandName: z.string().trim().min(2).max(60),
  brandUrl: z.string().trim().url().max(300).optional().or(z.literal('')),
  points: z.coerce.number().int().min(MIN_SPONSOR_POINTS).max(MAX_SPONSOR_POINTS)
});

/** Sponsors and the pool behind one competition. */
export async function GET(req: Request) {
  try {
    const me = await getCurrentUser().catch(() => null);
    const contestId = new URL(req.url).searchParams.get('contestId');
    if (!contestId) {
      return ok({ minPoints: MIN_SPONSOR_POINTS, maxPoints: MAX_SPONSOR_POINTS, maxSponsors: MAX_SPONSORS_PER_CONTEST, signedIn: Boolean(me) });
    }
    const [sponsors, pool] = await Promise.all([sponsorsFor(contestId), sponsorPoolFor(contestId)]);
    return ok({ sponsors, pool, minPoints: MIN_SPONSOR_POINTS, maxPoints: MAX_SPONSOR_POINTS, signedIn: Boolean(me) });
  } catch (e) {
    return handleError(e);
  }
}

/** Puts points behind a competition. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`sponsor:${user.id}`, 10, 24 * 60 * 60);
    const body = bodySchema.parse(await readJson(req));
    const result = await sponsorContest(user.id, {
      contestId: body.contestId,
      brandName: body.brandName,
      brandUrl: body.brandUrl || null,
      points: body.points
    });
    return ok(result, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
