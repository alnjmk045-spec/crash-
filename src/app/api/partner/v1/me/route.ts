import { withPartnerKey } from '@/lib/partner/api-auth';
import { statsForPartners } from '@/lib/partner/agents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The partner's own account: code, level, status and totals. Points are
 * read-only here; nothing in the partner API can move a balance.
 */
export async function GET(req: Request) {
  return withPartnerKey(req, 'partner.read', async (ctx) => {
    const stats = (await statsForPartners([ctx.partnerId])).get(ctx.partnerId) ?? null;
    return {
      partner: { code: ctx.code, level: ctx.level, status: ctx.status },
      stats: stats
        ? {
            clicks: stats.clicks,
            signups: stats.signups,
            pendingPoints: stats.pendingPoints,
            paidPoints: stats.paidPoints
          }
        : null,
      scopes: ctx.scopes
    };
  });
}
