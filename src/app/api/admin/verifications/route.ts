import { prisma } from '@/lib/db';
import { refundVerificationFee } from '@/lib/paid-verification';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { notify } from '@/lib/notify';
import { audit } from '@/lib/audit';
import { clientIp } from '@/lib/http';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/admin/verifications — review queue plus the accounts already verified. */
export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const url = new URL(req.url);
    const status = url.searchParams.get('status');

    const [items, verifiedAccounts, counts] = await Promise.all([
      prisma.verificationRequest.findMany({
        where: status ? { status: status as never } : {},
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        take: 100,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              verified: true,
              isRoot: true,
              role: true,
              pointsBalance: true,
              createdAt: true,
              profile: { select: { displayName: true, avatarUrl: true } },
              _count: { select: { followsTo: true, videos: true } }
            }
          }
        }
      }),
      prisma.user.findMany({
        where: { verified: true },
        orderBy: { verifiedAt: 'desc' },
        take: 50,
        select: {
          id: true,
          username: true,
          verifiedAt: true,
          isRoot: true,
          role: true,
          profile: { select: { displayName: true, avatarUrl: true } }
        }
      }),
      prisma.verificationRequest.groupBy({ by: ['status'], _count: true })
    ]);

    const byStatus: Record<string, number> = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
    for (const row of counts) byStatus[row.status] = row._count;

    return ok({ items, verifiedAccounts, counts: byStatus });
  } catch (e) {
    return handleError(e);
  }
}

const decisionSchema = z.object({
  requestId: z.string().min(1),
  action: z.enum(['approve', 'reject']),
  note: z.string().max(300).optional()
});

/** POST /api/admin/verifications — approve (grants the blue check) or reject. */
export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.write');
    const ip = clientIp(req);
    const body = decisionSchema.parse(await readJson(req));

    const request = await prisma.verificationRequest.findUnique({
      where: { id: body.requestId },
      include: { user: { select: { id: true, username: true } } }
    });
    if (!request) throw new ApiError(404, 'الطلب غير موجود', 'NOT_FOUND');
    if (request.status !== 'PENDING') throw new ApiError(409, 'تمت مراجعة هذا الطلب بالفعل', 'ALREADY_REVIEWED');

    const approve = body.action === 'approve';
    const now = new Date();

    await prisma.$transaction([
      prisma.verificationRequest.update({
        where: { id: request.id },
        data: {
          status: approve ? 'APPROVED' : 'REJECTED',
          adminNote: body.note ?? null,
          reviewedById: actor.id,
          reviewedAt: now
        }
      }),
      prisma.user.update({
        where: { id: request.userId },
        data: {
          verified: approve,
          verifiedAt: approve ? now : null,
          verificationNote: body.note ?? null
        }
      })
    ]);

    // A rejected request returns its fee in full. Idempotent and a no-op on a
    // free request.
    if (!approve) {
      await refundVerificationFee({
        id: request.id,
        userId: request.userId,
        feePoints: request.feePoints,
        feeRefundedAt: request.feeRefundedAt
      }).catch(() => undefined);
    }

    await notify({
      userId: request.userId,
      type: 'SYSTEM',
      title: approve ? 'تم توثيق حسابك ✅' : 'طلب التوثيق مرفوض',
      body: approve
        ? 'الشارة الزرقاء ظاهرة الآن جنب اسمك في كل مكان.'
        : body.note || 'لم يتم قبول الطلب. تقدر تقدّم طلب جديد ببيانات أوضح.',
      link: `/u/${request.user.username}`
    });

    await audit({
      actorId: actor.id,
      action: approve ? 'VERIFICATION_APPROVE' : 'VERIFICATION_REJECT',
      targetType: 'user',
      targetId: request.userId,
      metadata: { requestId: request.id, note: body.note ?? null },
      ip
    });

    return ok({ updated: true, verified: approve });
  } catch (e) {
    return handleError(e);
  }
}
