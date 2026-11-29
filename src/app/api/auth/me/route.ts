import { prisma } from '@/lib/db';
import { getCurrentUser, requireUser, toSafeUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { permissionsFor } from '@/lib/rbac';
import { pointsToNextLevel } from '@/lib/points';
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
  country: z.string().max(2).optional().nullable(),
  language: z.enum(['ar', 'en']).optional(),
  website: z.string().url().max(200).optional().nullable(),
  // Open/closed switch for the public followers list.
  followersVisible: z.boolean().optional()
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return ok({ user: null });
    const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
    const permissions = await permissionsFor(user);
    const staff = user.role === 'STAFF' ? await prisma.staffMember.findUnique({ where: { userId: user.id } }) : null;
    return ok({
      user: { ...toSafeUser(user), profile, permissions, staff, level: pointsToNextLevel(user.pointsBalance) }
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = updateSchema.parse(await readJson(req));
    const profile = await prisma.profile.update({ where: { userId: user.id }, data: body });
    return ok({ profile });
  } catch (e) {
    return handleError(e);
  }
}
