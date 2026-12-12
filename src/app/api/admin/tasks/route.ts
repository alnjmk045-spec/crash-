import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { audit } from '@/lib/audit';
import { ensureDefaultTasks } from '@/lib/tasks';
import { SponsorError, validateSponsorForWrite } from '@/lib/task-sponsor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const METRICS = [
  'DAILY_LOGIN', 'WATCH_VIDEOS', 'LIKE_VIDEOS', 'COMMENT_VIDEOS', 'PUBLISH_VIDEO',
  'FOLLOW_USERS', 'PLAY_GAMES', 'WATCH_REWARDED_ADS', 'INVITE_FRIENDS'
] as const;

const body = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[a-z0-9-]+$/),
  kind: z.enum(['DAILY', 'WEEKLY', 'SPECIAL', 'ONE_TIME']),
  metric: z.enum(METRICS),
  titleAr: z.string().trim().min(1).max(120),
  titleEn: z.string().trim().min(1).max(120),
  descriptionAr: z.string().max(300).default(''),
  descriptionEn: z.string().max(300).default(''),
  icon: z.string().max(8).default('🎯'),
  target: z.number().int().min(1).max(100000),
  // Hard ceiling so a typo can't mint huge point rewards.
  rewardPoints: z.number().int().min(1).max(1000),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  active: z.boolean().default(true),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  // Sponsor attribution. Empty clears it; a value that is not an http(s) link is refused.
  sponsorName: z.string().trim().max(60).nullable().optional(),
  sponsorUrl: z.string().trim().max(500).nullable().optional(),
  sponsorLogoUrl: z.string().trim().max(500).nullable().optional()
});

export async function GET() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'games.read');
    await ensureDefaultTasks();
    const tasks = await prisma.task.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { claims: true } } }
    });
    return ok({ tasks });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'games.manage');
    const data = body.parse(await readJson(req));
    const sponsor = validateSponsorForWrite({ name: data.sponsorName, url: data.sponsorUrl, logoUrl: data.sponsorLogoUrl });
    const task = await prisma.task.create({
      data: {
        ...data,
        sponsorName: sponsor.name,
        sponsorUrl: sponsor.url,
        sponsorLogoUrl: sponsor.logoUrl,
        startsAt: data.startsAt ? new Date(data.startsAt) : null,
        endsAt: data.endsAt ? new Date(data.endsAt) : null
      }
    });
    await audit({ actorId: actor.id, action: 'USER_UPDATE', targetType: 'task', targetId: task.id, metadata: { op: 'task.create', code: task.code } });
    return ok({ task });
  } catch (e) {
    return handleError(sponsorError(e));
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'games.manage');
    const { id, ...rest } = z.object({ id: z.string().min(1) }).passthrough().parse(await readJson(req));
    const data = body.partial().parse(rest);
    const exists = await prisma.task.findUnique({
      where: { id },
      select: { id: true, sponsorName: true, sponsorUrl: true, sponsorLogoUrl: true }
    });
    if (!exists) throw new ApiError(404, 'المهمة غير موجودة', 'NOT_FOUND');
    // Only touch the sponsor columns when the payload carries one of them, and
    // validate against the merged result so clearing a name also drops its link.
    const sponsorTouched = 'sponsorName' in rest || 'sponsorUrl' in rest || 'sponsorLogoUrl' in rest;
    const sponsor = sponsorTouched
      ? validateSponsorForWrite({
          name: 'sponsorName' in rest ? data.sponsorName : exists.sponsorName,
          url: 'sponsorUrl' in rest ? data.sponsorUrl : exists.sponsorUrl,
          logoUrl: 'sponsorLogoUrl' in rest ? data.sponsorLogoUrl : exists.sponsorLogoUrl
        })
      : null;
    const task = await prisma.task.update({
      where: { id },
      data: {
        ...data,
        ...(sponsor ? { sponsorName: sponsor.name, sponsorUrl: sponsor.url, sponsorLogoUrl: sponsor.logoUrl } : {}),
        ...(data.startsAt !== undefined ? { startsAt: data.startsAt ? new Date(data.startsAt) : null } : {}),
        ...(data.endsAt !== undefined ? { endsAt: data.endsAt ? new Date(data.endsAt) : null } : {})
      }
    });
    await audit({ actorId: actor.id, action: 'USER_UPDATE', targetType: 'task', targetId: id, metadata: { op: 'task.update', fields: Object.keys(data) } });
    return ok({ task });
  } catch (e) {
    return handleError(sponsorError(e));
  }
}

/** A sponsor field the admin typed wrong is a 400 with the reason, not a 500. */
function sponsorError(e: unknown) {
  return e instanceof SponsorError ? new ApiError(400, e.message, 'BAD_SPONSOR') : e;
}
