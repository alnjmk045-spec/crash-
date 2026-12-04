import { prisma } from '@/lib/db';
import { getCurrentUser, requireUser, toSafeUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { normalizeCountry } from '@/lib/countries';
import { permissionsFor } from '@/lib/rbac';
import { isInShift } from '@/lib/shift';
import { pointsToNextLevel } from '@/lib/points';
import { bumpMemberDay } from '@/lib/metrics';
import { isAllowedImageValue, MAX_INLINE_IMAGE_CHARS } from '@/lib/media';
import { z } from 'zod';

export const runtime = 'nodejs';

/** Accepts a hosted https URL or an inline image the browser already resized. */
const imageValue = z
  .string()
  .max(MAX_INLINE_IMAGE_CHARS + 1000)
  .refine((v) => isAllowedImageValue(v), {
    message: 'الصورة غير صالحة — اختر صورة JPG أو PNG أو WebP'
  });

const updateSchema = z.object({
  displayName: z.string().min(2).max(50).optional(),
  bio: z.string().max(300).optional(),
  avatarUrl: imageValue.optional().nullable(),
  bannerUrl: imageValue.optional().nullable(),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'INVALID_COUNTRY')
    .optional()
    .nullable(),
  language: z.enum(['ar', 'en']).optional(),
  website: z.string().url().max(200).optional().nullable(),
  // Open/closed switch for the public followers list.
  followersVisible: z.boolean().optional(),
  showOnLeaderboard: z.boolean().optional()
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return ok({ user: null });
    const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
    const permissions = await permissionsFor(user);
    // Which reminder channels this member actually has, so the app can ask for
    // one instead of letting the evening nudge find nobody to talk to.
    const pushSubs = await prisma.pushSubscription.count({ where: { userId: user.id } });
    // Funnel counter: an active member-day, counted once per member per day.
    await bumpMemberDay(user.id);
    const staff = user.role === 'STAFF' ? await prisma.staffMember.findUnique({ where: { userId: user.id } }) : null;
    // Working-hours state for staff accounts so the panel can explain an
    // out-of-shift block instead of failing silently. Root never carries one.
    let shift = null;
    let withinShift = true;
    if (staff && !user.isRoot) {
      shift = await prisma.staffShift.findUnique({ where: { userId: user.id } });
      withinShift = isInShift(shift);
    }
    return ok({
      user: {
        ...toSafeUser(user),
        profile,
        permissions,
        staff: staff ? { ...staff, shift, withinShift } : null,
        level: pointsToNextLevel(user.pointsBalance),
        channels: { telegram: Boolean(user.telegramId), push: pushSubs > 0 }
      }
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = updateSchema.parse(await readJson(req));
    // Reject codes that are not in the country registry: the flag and the
    // declared-vs-detected comparison both depend on a real ISO code.
    if (body.country && !normalizeCountry(body.country)) {
      throw new ApiError(422, 'الدولة غير معروفة / Unknown country', 'INVALID_COUNTRY');
    }
    const profile = await prisma.profile.update({ where: { userId: user.id }, data: body });
    return ok({ profile });
  } catch (e) {
    return handleError(e);
  }
}
