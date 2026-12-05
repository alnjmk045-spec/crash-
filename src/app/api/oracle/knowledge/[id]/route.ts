import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { hasPermission } from '@/lib/rbac';
import { oracleActor, requireOracleStaff } from '@/lib/oracle/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  titleAr: z.string().trim().min(3).max(160).optional(),
  bodyAr: z.string().trim().min(10).max(20000).optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(12).optional(),
  audiences: z.array(z.enum(['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'])).min(1).max(4).optional(),
  // ARCHIVED is a status value, not a schema change: the column is a String.
  // Archived entries stay in the table but leave the assistant's reach.
  status: z.enum(['PUBLISHED', 'DRAFT', 'ARCHIVED']).optional()
});

async function assertWriter() {
  const actor = await oracleActor();
  await requireOracleStaff(actor);
  const principal = { ...actor.user, permissions: actor.permissions };
  const allowed = hasPermission(principal, 'help.manage') || hasPermission(principal, 'settings.write');
  if (!allowed) throw new ApiError(403, 'تعديل قاعدة المعرفة محتاج صلاحية help.manage أو settings.write', 'ORACLE_KB_FORBIDDEN');
  return actor;
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    await assertWriter();
    const body = patchSchema.parse(await readJson(req));
    const existing = await prisma.oracleKnowledgeEntry.findUnique({ where: { id: params.id }, select: { id: true, source: true } });
    if (!existing) throw new ApiError(404, 'المدخل غير موجود', 'ORACLE_KB_NOT_FOUND');
    if (existing.source !== 'manual') {
      throw new ApiError(409, 'المدخل ده مش من قاعدة المعرفة المكتوبة — عدّله من مصدره', 'ORACLE_KB_READONLY');
    }
    const entry = await prisma.oracleKnowledgeEntry.update({
      where: { id: params.id },
      data: body,
      select: { id: true, slug: true, titleAr: true, status: true }
    });
    return ok({ entry });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    await assertWriter();
    const existing = await prisma.oracleKnowledgeEntry.findUnique({ where: { id: params.id }, select: { id: true, source: true } });
    if (!existing) throw new ApiError(404, 'المدخل غير موجود', 'ORACLE_KB_NOT_FOUND');
    if (existing.source !== 'manual') {
      throw new ApiError(409, 'المدخل ده مش من قاعدة المعرفة المكتوبة — مينفعش يتمسح من هنا', 'ORACLE_KB_READONLY');
    }
    await prisma.oracleKnowledgeEntry.delete({ where: { id: params.id } });
    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}
