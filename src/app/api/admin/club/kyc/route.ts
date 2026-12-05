import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { clubAudit } from '@/lib/club/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  id: z.string().min(1),
  action: z.enum(['APPROVE', 'REJECT']),
  note: z.string().trim().max(300).optional()
});

export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const status = new URL(req.url).searchParams.get('status');
    const where = status && ['PENDING', 'APPROVED', 'REJECTED'].includes(status) ? { status: status as 'PENDING' } : {};
    const documents = await prisma.clubKycDocument.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      // The base64 payload is never returned in the list.
      select: {
        id: true,
        accountId: true,
        kind: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        status: true,
        note: true,
        createdAt: true,
        account: { select: { username: true, email: true, country: true, kycStatus: true } }
      }
    });
    return ok({ documents });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.write');
    const body = schema.parse(await readJson(req));

    const doc = await prisma.clubKycDocument.findUnique({ where: { id: body.id } });
    if (!doc) throw new ApiError(404, 'المستند غير موجود / Document not found', 'NOT_FOUND');
    if (doc.status !== 'PENDING') return ok({ document: doc, alreadyReviewed: true });

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.clubKycDocument.update({
        where: { id: doc.id },
        data: {
          status: body.action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          reviewedBy: actor.id,
          reviewedAt: new Date(),
          note: body.note?.trim() || null
        },
        select: { id: true, status: true, note: true, accountId: true }
      });
      if (body.action === 'APPROVE') {
        await tx.clubAccount.update({ where: { id: doc.accountId }, data: { kycStatus: 'VERIFIED' } });
      }
      return next;
    });

    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: body.action === 'APPROVE' ? 'CLUB_KYC_APPROVED' : 'CLUB_KYC_REJECTED',
      targetType: 'ClubKycDocument',
      targetId: doc.id,
      meta: { accountId: doc.accountId, note: body.note ?? null }
    });

    return ok({ document: updated });
  } catch (e) {
    return handleError(e);
  }
}
