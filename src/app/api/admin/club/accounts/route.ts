import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { handleError, ok, readJson } from '@/lib/http';
import { clubAudit } from '@/lib/club/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'CLOSED']).optional(),
  kycStatus: z.enum(['NONE', 'PENDING', 'VERIFIED', 'REJECTED']).optional(),
  note: z.string().trim().max(300).optional()
});

export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const q = new URL(req.url).searchParams.get('q')?.trim();
    const rows = await prisma.clubAccount.findMany({
      where: q
        ? { OR: [{ username: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] }
        : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        username: true,
        email: true,
        country: true,
        currency: true,
        status: true,
        kycStatus: true,
        agentId: true,
        createdAt: true,
        lastLoginAt: true,
        wallet: { select: { balance: true, locked: true } }
      }
    });
    return ok({ accounts: rows });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.write');
    const body = patchSchema.parse(await readJson(req));
    const data: Record<string, unknown> = {};
    if (body.status) data.status = body.status;
    if (body.kycStatus) data.kycStatus = body.kycStatus;
    const account = await prisma.clubAccount.update({ where: { id: body.id }, data });
    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: 'CLUB_ACCOUNT_REVIEWED',
      targetType: 'ClubAccount',
      targetId: account.id,
      meta: { status: account.status, kycStatus: account.kycStatus, note: body.note ?? null }
    });
    return ok({ account: { id: account.id, status: account.status, kycStatus: account.kycStatus } });
  } catch (e) {
    return handleError(e);
  }
}
