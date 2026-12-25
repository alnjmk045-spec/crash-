import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { checkRateLimit, ipKey } from '@/lib/rate-limit';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { z } from 'zod';
import { bucketFor, hashIp, viewerKey } from '@/lib/antifraud';
import { addEarning } from '@/lib/earnings';
import { getSettings } from '@/lib/settings';

export const runtime = 'nodejs';

const eventSchema = z.object({
  creativeId: z.string().cuid(),
  type: z.enum(['IMPRESSION', 'QUALIFIED_VIEW', 'CLICK']),
  qualified: z.boolean().default(false),
  creatorId: z.string().cuid().optional()
});

/**
 * Records ad events with dedupe (one per viewer/creative/type/6h bucket),
 * recomputes campaign spend from billable events, and never charges more
 * than the campaign budget.
 */
export async function POST(req: Request) {
  try {
    const settings = await getSettings();
    if (!settings.adsEnabled) throw new ApiError(403, 'الإعلانات متوقفة', 'ADS_DISABLED');

    const viewer = await getCurrentUser();
    const ip = clientIp(req);
    await checkRateLimit(`ads-event-ip:${ipKey(ip)}`, 600, 60);
    const ua = req.headers.get('user-agent') || '';
    const body = eventSchema.parse(await readJson(req));

    const creative = await prisma.adCreative.findUnique({
      where: { id: body.creativeId },
      include: { campaign: true }
    });
    if (!creative || !creative.active) throw new ApiError(404, 'الإعلان غير موجود', 'NOT_FOUND');
    const campaign = creative.campaign;
    if (campaign.status !== 'ACTIVE') throw new ApiError(409, 'الحملة غير نشطة', 'CAMPAIGN_INACTIVE');

    // skipDuplicates keeps the (creative, viewer, type, bucket) dedupe in the
    // database without asking Prisma to throw — a duplicate view is normal
    // traffic, not an error worth a log line.
    const inserted = await prisma.adEvent.createMany({
      data: [
        {
          campaignId: campaign.id,
          creativeId: creative.id,
          type: body.type,
          userId: viewer?.id,
          viewerKey: viewerKey(viewer?.id, ip, ua),
          qualified: body.type !== 'IMPRESSION' ? body.qualified : true,
          ipHash: hashIp(ip),
          bucket: bucketFor(new Date())
        }
      ],
      skipDuplicates: true
    });
    if (inserted.count === 0) return ok({ recorded: false, duplicate: true });

    // Recompute spend: CPM per 1000 impressions + CPC per click.
    const [impressions, clicks] = await Promise.all([
      prisma.adEvent.count({ where: { campaignId: campaign.id, type: 'IMPRESSION' } }),
      prisma.adEvent.count({ where: { campaignId: campaign.id, type: 'CLICK' } })
    ]);
    const computed = Math.floor((impressions * campaign.cpmCents) / 1000) + clicks * campaign.cpcCents;
    const spent = Math.min(campaign.budgetCents, computed);
    await prisma.campaign.update({
      where: { id: campaign.id },
      data: {
        spentCents: spent,
        ...(spent >= campaign.budgetCents ? { status: 'OUT_OF_BUDGET' } : {})
      }
    });

    // Creator revenue share for sponsored creator campaigns (qualified views only).
    if (body.type === 'QUALIFIED_VIEW' && body.qualified && body.creatorId && campaign.placements.includes('CREATOR')) {
      const share = Math.floor((campaign.cpmCents * settings.revenueSharePercent) / 100);
      if (share > 0) {
        await addEarning({
          userId: body.creatorId,
          amountCents: share,
          reason: 'AD_REVENUE_SHARE',
          campaignId: campaign.id,
          refType: 'ad_event',
          refId: creative.id,
          idempotencyKey: `adshare:${campaign.id}:${body.creatorId}:${bucketFor(new Date())}`
        }).catch(() => null);
      }
    }

    return ok({ recorded: true, spentCents: spent });
  } catch (e) {
    return handleError(e);
  }
}
