import { getCurrentUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { affiliateCatalogue, myAffiliateLinks } from '@/lib/affiliate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The catalogue, plus the caller's own links and numbers. */
export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    const [products, links] = await Promise.all([
      affiliateCatalogue(),
      me ? myAffiliateLinks(me.id) : Promise.resolve([])
    ]);
    const confirmedPoints = links.reduce((sum, l) => sum + l.confirmedPoints, 0);
    const clicks = links.reduce((sum, l) => sum + l.clicks, 0);
    return ok({ products, links, confirmedPoints, clicks, signedIn: Boolean(me) });
  } catch (e) {
    return handleError(e);
  }
}
