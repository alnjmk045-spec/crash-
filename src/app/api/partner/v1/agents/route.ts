import { withPartnerKey } from '@/lib/partner/api-auth';
import { networkWithStats } from '@/lib/partner/agents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The partner's own downline, with each child's clicks, signups and points. */
export async function GET(req: Request) {
  return withPartnerKey(req, 'agents.read', async (ctx) => ({
    agents: await networkWithStats(ctx.partnerId)
  }));
}
