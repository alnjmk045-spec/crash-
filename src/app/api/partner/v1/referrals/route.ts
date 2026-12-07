import { prisma } from '@/lib/db';
import { withPartnerKey } from '@/lib/partner/api-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Daily clicks and signups for the last N days, oldest first. */
export async function GET(req: Request) {
  return withPartnerKey(req, 'reports.read', async (ctx) => {
    const url = new URL(req.url);
    const days = Math.min(Math.max(Number(url.searchParams.get('days') ?? 30) || 30, 1), 90);
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const clicks = await prisma.partnerClick.findMany({
      where: { partnerId: ctx.partnerId, createdAt: { gte: since } },
      select: { createdAt: true, convertedUserId: true },
      take: 20000
    });

    const byDay = new Map<string, { clicks: number; signups: number }>();
    for (let i = 0; i < days; i++) {
      const d = new Date(since.getTime() + i * 24 * 60 * 60 * 1000);
      byDay.set(d.toISOString().slice(0, 10), { clicks: 0, signups: 0 });
    }
    for (const c of clicks) {
      const key = c.createdAt.toISOString().slice(0, 10);
      const row = byDay.get(key);
      if (!row) continue;
      row.clicks += 1;
      if (c.convertedUserId) row.signups += 1;
    }

    return {
      days,
      series: [...byDay].map(([date, v]) => ({ date, ...v })),
      totals: {
        clicks: clicks.length,
        signups: clicks.filter((c) => c.convertedUserId).length
      }
    };
  });
}
