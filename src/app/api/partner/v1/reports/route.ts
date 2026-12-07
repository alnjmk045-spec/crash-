import { withPartnerKey } from '@/lib/partner/api-auth';
import { statsForPartners } from '@/lib/partner/agents';
import { partnerStats } from '@/lib/partners';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Totals, dues and the network's own numbers in one answer. */
export async function GET(req: Request) {
  return withPartnerKey(req, 'reports.read', async (ctx) => {
    const [stats, childStats] = await Promise.all([partnerStats(ctx.partnerId), statsForPartners([ctx.partnerId])]);
    const mine = childStats.get(ctx.partnerId) ?? null;
    return {
      partner: { code: ctx.code, level: ctx.level, status: ctx.status },
      totals: stats,
      network: mine
        ? { clicks: mine.clicks, signups: mine.signups, pendingPoints: mine.pendingPoints, paidPoints: mine.paidPoints }
        : null
    };
  });
}
