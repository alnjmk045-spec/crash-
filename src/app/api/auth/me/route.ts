import { prisma } from '@/lib/db';
import { getCurrentUser, requireUser, toSafeUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { permissionsFor } from '@/lib/rbac';
import { pointsToNextLevel } from '@/lib/points';
import { z } from 'zod';

export const runtime = 'nodejs';

const updateSchema = z.object({
  displayName: z.string().min(2).max(50).optional(),
  bio: z.string().max(300).optional(),
  avatarUrl: z.string().url().max(500).optional().nullable(),
  bannerUrl: z.string().url().max(500).optional().nullable(),
  country: z.string().max(2).optional().nullable(),
  language: z.enum(['ar', 'en']).optional(),
  website: z.string().url().max(200).optional().nullable()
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
