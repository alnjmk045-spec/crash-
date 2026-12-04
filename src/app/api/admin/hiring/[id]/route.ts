import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { audit } from '@/lib/audit';
import { APPLICATION_STATUSES } from '@/lib/jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  hrNote: z.string().trim().max(1000).nullable().optional()
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'hiring.manage');
    const body = patchSchema.parse(await readJson(req));
    const existing = await prisma.hiringApplication.findUnique({ where: { id: params.id }, select: { id: true } });
    if (!existing) return fail(404, 'الطلب غير موجود', 'NOT_FOUND');
    const application = await prisma.hiringApplication.update({ where: { id: params.id }, data: body });
    await audit({ actorId: user.id, action: 'SETTINGS_UPDATE', targetType: 'hiring_application', targetId: application.id, metadata: { event: 'triaged', status: application.status } });
    return ok({ application });
  } catch (e) {
    return handleError(e);
  }
}
