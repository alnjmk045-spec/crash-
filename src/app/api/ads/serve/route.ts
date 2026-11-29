import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';
import { getSettings } from '@/lib/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PLACEMENTS = ['FEED', 'SHORTS', 'BANNER', 'GAME', 'CREATOR'] as const;
type Placement = (typeof PLACEMENTS)[number];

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

    const campaign = await prisma.campaign.findFirst({
      where: {
        status: 'ACTIVE',
        placements: { has: placement },
        startsAt: { lte: now },
        endsAt: { gte: now },
        advertiser: { verified: true }
      },
      orderBy: { cpmCents: 'desc' },
      include: { creatives: { where: { active: true } }, advertiser: { select: { companyName: true } } }
    });

    // Rotate between the campaign's creatives so one ad is not shown forever.
    const pool = campaign?.creatives ?? [];
    const creative = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : undefined;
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
