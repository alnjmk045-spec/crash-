import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';
import { getSettings } from '@/lib/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Returns one eligible creative for a placement. Never returns an unapproved campaign. */
export async function GET(req: Request) {
  try {
    const settings = await getSettings();
    if (!settings.adsEnabled) return ok({ ad: null, reason: 'ADS_DISABLED' });

    const url = new URL(req.url);
    const placement = url.searchParams.get('placement') || 'FEED';
    const now = new Date();

    const campaign = await prisma.campaign.findFirst({
      where: {
        status: 'ACTIVE',
        placements: { has: placement as never },
        startsAt: { lte: now },
        endsAt: { gte: now },
        advertiser: { verified: true }
      },
      orderBy: { cpmCents: 'desc' },
      include: { creatives: { where: { active: true }, take: 1 }, advertiser: { select: { companyName: true } } }
    });

    const creative = campaign?.creatives[0];
    if (!campaign || !creative || campaign.spentCents >= campaign.budgetCents) {
      return ok({ ad: null, reason: 'NO_ELIGIBLE_CAMPAIGN' });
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
