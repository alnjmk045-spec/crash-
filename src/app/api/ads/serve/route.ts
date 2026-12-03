import { prisma } from '@/lib/db';
import { ok, handleError, clientIp } from '@/lib/http';
import { getSettings } from '@/lib/settings';
import { getCurrentUser } from '@/lib/auth';
import { viewerKey } from '@/lib/antifraud';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PLACEMENTS = ['FEED', 'SHORTS', 'BANNER', 'GAME', 'CREATOR'] as const;
type Placement = (typeof PLACEMENTS)[number];

/** One viewer sees the same creative at most this many times per rolling 24h. */
const MAX_DAILY_IMPRESSIONS_PER_CREATIVE = 3;
/** How many top-CPM campaigns compete for a slot before the slot stays empty. */
const CAMPAIGN_CANDIDATES = 3;

/** Accepts any casing (feed / Feed) and rejects unknown values instead of
 *  letting Prisma throw on an invalid enum member. */
function normalizePlacement(raw: string | null): Placement | null {
  const value = (raw || 'FEED').trim().toUpperCase();
  return (PLACEMENTS as readonly string[]).includes(value) ? (value as Placement) : null;
}

/** Returns one eligible creative for a placement. Never returns an unapproved campaign. */
export async function GET(req: Request) {
  try {
    const settings = await getSettings();
    if (!settings.adsEnabled) return ok({ ad: null, reason: 'ADS_DISABLED' });

    const url = new URL(req.url);
    const placement = normalizePlacement(url.searchParams.get('placement'));
    if (!placement) return ok({ ad: null, reason: 'INVALID_PLACEMENT' });
    const now = new Date();

    const campaigns = await prisma.campaign.findMany({
      where: {
        status: 'ACTIVE',
        placements: { has: placement },
        startsAt: { lte: now },
        endsAt: { gte: now },
        advertiser: { verified: true }
      },
      orderBy: { cpmCents: 'desc' },
      take: CAMPAIGN_CANDIDATES,
      include: { creatives: { where: { active: true } }, advertiser: { select: { companyName: true } } }
    });

    // Frequency cap: one viewer sees the same creative at most
    // MAX_DAILY_IMPRESSIONS_PER_CREATIVE times per rolling 24h. Capped
    // creatives fall through to the next campaign; if everything is capped
    // the slot stays empty instead of spamming the viewer.
    const viewer = await getCurrentUser().catch(() => null);
    const vk = viewerKey(viewer?.id, clientIp(req), req.headers.get('user-agent') || '');
    const creativeIds = campaigns.flatMap((c) => c.creatives.map((x) => x.id));
    const counts = creativeIds.length
      ? await prisma.adEvent.groupBy({
          by: ['creativeId'],
          where: { creativeId: { in: creativeIds }, type: 'IMPRESSION', viewerKey: vk, createdAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) } },
          _count: { _all: true }
        })
      : [];
    const seenCount = new Map(counts.map((c) => [c.creativeId, c._count._all]));

    let campaign: (typeof campaigns)[number] | undefined;
    let creative: (typeof campaigns)[number]['creatives'][number] | undefined;
    for (const c of campaigns) {
      if (c.spentCents >= c.budgetCents) continue;
      const fresh = c.creatives.filter((cr) => (seenCount.get(cr.id) ?? 0) < MAX_DAILY_IMPRESSIONS_PER_CREATIVE);
      if (fresh.length === 0) continue;
      campaign = c;
      creative = fresh[Math.floor(Math.random() * fresh.length)];
      break;
    }

    if (!campaign || !creative) {
      return ok({ ad: null, reason: campaigns.length > 0 ? 'FREQUENCY_CAPPED' : 'NO_ELIGIBLE_CAMPAIGN' });
    }

    return ok({
      ad: {
        campaignId: campaign.id,
        creativeId: creative.id,
        headline: creative.headline,
        body: creative.body,
        mediaUrl: creative.mediaUrl,
        thumbnailUrl: creative.thumbnailUrl,
        ctaText: creative.ctaText,
        ctaUrl: creative.ctaUrl,
        type: creative.type,
        advertiser: campaign.advertiser.companyName,
        sponsored: true
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
