import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { isCloudinaryImageUrl, isHttpUrl } from '@/lib/offers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  titleAr: z.string().trim().min(1).max(120),
  titleEn: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(500).default(''),
  perkAr: z.string().trim().max(120).default(''),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || isCloudinaryImageUrl(v), 'صورة العرض لازم تكون مرفوعة من هنا')
    .optional()
    .nullable(),
  linkUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || isHttpUrl(v), 'رابط العرض لازم يكون http أو https')
    .optional()
    .nullable(),
  linkLabelAr: z.string().trim().max(60).optional().nullable(),
  linkLabelEn: z.string().trim().max(60).optional().nullable(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  active: z.boolean().default(true)
});

function normalize<T extends { imageUrl?: string | null; linkUrl?: string | null; linkLabelAr?: string | null; linkLabelEn?: string | null }>(b: T) {
  return { ...b, imageUrl: b.imageUrl || null, linkUrl: b.linkUrl || null, linkLabelAr: b.linkLabelAr || null, linkLabelEn: b.linkLabelEn || null };
}

const patchSchema = bodySchema.partial().extend({ id: z.string().min(1) });

export async function GET() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'games.read');
    const offers = await prisma.offer.findMany({ orderBy: { startsAt: 'desc' }, take: 100 });
    return ok({ offers });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'games.manage');
    const body = bodySchema.parse(await readJson(req));
    if (body.endsAt <= body.startsAt) {
      return fail(422, 'وقت الانتهاء قبل وقت البداية', 'END_BEFORE_START');
    }
    const offer = await prisma.offer.create({ data: normalize(body) });
    return ok({ offer });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'games.manage');
    const { id, ...rest } = patchSchema.parse(await readJson(req));
    const data = normalize(rest);
    if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
      return fail(422, 'وقت الانتهاء قبل وقت البداية', 'END_BEFORE_START');
    }
    const offer = await prisma.offer.update({ where: { id }, data });
    return ok({ offer });
  } catch (e) {
    return handleError(e);
  }
}
