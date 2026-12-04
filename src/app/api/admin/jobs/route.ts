import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { audit } from '@/lib/audit';
import { jobSchema } from '@/lib/jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Job openings offered in the Telegram bot. Root and management_supervisor only (hiring.manage). */
export async function GET() {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'hiring.manage');
    const jobs = await prisma.jobOpening.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], take: 200 });
    const counts = await prisma.hiringApplication.groupBy({ by: ['jobId'], _count: { _all: true } });
    const byJob = new Map(counts.map((c) => [c.jobId, c._count._all]));
    return ok({ jobs: jobs.map((j) => ({ ...j, applications: byJob.get(j.id) ?? 0 })) });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'hiring.manage');
    const body = jobSchema.parse(await readJson(req));
    const last = await prisma.jobOpening.findFirst({ orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
    const job = await prisma.jobOpening.create({
      data: { ...body, slug: `job-${randomBytes(4).toString('hex')}`, sortOrder: (last?.sortOrder ?? 0) + 1 }
    });
    await audit({ actorId: user.id, action: 'SETTINGS_UPDATE', targetType: 'job_opening', targetId: job.id, metadata: { event: 'created' } });
    return ok({ job });
  } catch (e) {
    return handleError(e);
  }
}
