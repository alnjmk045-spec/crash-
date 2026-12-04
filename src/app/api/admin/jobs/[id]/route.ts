import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { audit } from '@/lib/audit';
import { jobSchema } from '@/lib/jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'hiring.manage');
    const body = jobSchema.partial().parse(await readJson(req));
    const existing = await prisma.jobOpening.findUnique({ where: { id: params.id }, select: { id: true } });
    if (!existing) return fail(404, 'الوظيفة غير موجودة', 'NOT_FOUND');
    const job = await prisma.jobOpening.update({ where: { id: params.id }, data: body });
    await audit({
      actorId: user.id,
      action: 'SETTINGS_UPDATE',
      targetType: 'job_opening',
      targetId: job.id,
      metadata: { event: body.active === undefined ? 'edited' : body.active ? 'opened' : 'closed' }
    });
    return ok({ job });
  } catch (e) {
    return handleError(e);
  }
}
