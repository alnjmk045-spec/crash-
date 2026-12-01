import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { campaignSchema } from '@/lib/validation';
import { getSettings } from '@/lib/settings';
import { permissionsFor } from '@/lib/rbac';
import { alertAdmins, egp } from '@/lib/admin-alerts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const perms = await permissionsFor(user);
    const canSeeAll = user.isRoot || perms.includes('ads.read');
    const campaigns = await prisma.campaign.findMany({
      where: canSeeAll ? {} : { ownerId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        advertiser: { select: { companyName: true, verified: true } },
        creatives: { where: { active: true }, take: 1 },
        _count: { select: { events: true } }
      },
      take: 100
    });
    return ok({ items: campaigns, canSeeAll });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`ads-campaigns:${user.id}`, 20, 3600);
    const settings = await getSettings();
    if (!settings.adsEnabled) throw new ApiError(403, 'نظام الإعلانات متوقف حاليًا', 'ADS_DISABLED');

    const body = campaignSchema.parse(await readJson(req));
    if (body.endsAt <= body.startsAt) throw new ApiError(422, 'تاريخ النهاية يجب أن يكون بعد البداية', 'BAD_DATES');

    const advertiser = await prisma.advertiser.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        companyName: body.companyName || user.username,
        contactEmail: user.email
      },
      update: body.companyName ? { companyName: body.companyName } : {}
    });

    const campaign = await prisma.campaign.create({
      data: {
        advertiserId: advertiser.id,
        ownerId: user.id,
        name: body.name,
        objective: body.objective,
        placements: body.placements,
        budgetCents: body.budgetCents,
        cpmCents: body.cpmCents,
        cpcCents: body.cpcCents,
        startsAt: body.startsAt,
        endsAt: body.endsAt,
        targetCountries: body.targetCountries,
        targetLanguages: body.targetLanguages,
        status: 'PENDING_REVIEW'
      }
    });
    await alertAdmins({
      kind: 'CAMPAIGN',
      title: `حملة بانتظار المراجعة: ${campaign.name}`,
      body: `الميزانية ${egp(campaign.budgetCents)} · المواضع: ${(campaign.placements || []).join(', ')}`,
      link: '/admin/campaigns',
      excludeUserIds: [user.id]
    });

    return ok({ campaign }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
