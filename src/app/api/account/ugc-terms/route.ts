import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { acceptUgcTerms, ugcTermsStatus } from '@/lib/ugc-terms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Whether this member has accepted the community (UGC) rules. */
export async function GET() {
  try {
    const me = await requireUser();
    return ok(await ugcTermsStatus(me.id));
  } catch (e) {
    return handleError(e);
  }
}

/** Record acceptance. Accepting is the member's own act, so it is explicit. */
export async function POST() {
  try {
    const me = await requireUser();
    const acceptedAt = await acceptUgcTerms(me.id);
    return ok({ accepted: true, acceptedAt });
  } catch (e) {
    return handleError(e);
  }
}
