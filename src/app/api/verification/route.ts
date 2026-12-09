import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { z } from 'zod';
import { alertAdmins } from '@/lib/admin-alerts';
import { refundVerificationFee, submitVerificationRequest, verificationPrice } from '@/lib/paid-verification';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const requestSchema = z.object({
  reason: z.string().trim().min(20, 'اكتب سبب واضح (20 حرف على الأقل)').max(800),
  proofUrl: z
    .string()
    .trim()
    .url('اللينك غير صالح')
    .max(300)
    .optional()
    .or(z.literal(''))
});

/**
 * GET /api/verification — the caller's latest verification request plus
 * whether they already hold the blue check.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const latest = await prisma.verificationRequest.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' }
    });
    return ok({
      verified: user.verified,
      verifiedAt: user.verifiedAt,
      note: user.verificationNote,
      request: latest,
      // The fee in force right now, so the page can show it before submitting.
      feePoints: await verificationPrice()
    });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * POST /api/verification — submit (or resubmit) a verification request.
 * One open request per account; rejected requests can be resubmitted.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`verification:${user.id}`, 5, 3600);
    if (user.verified) throw new ApiError(409, 'حسابك موثّق بالفعل ✅', 'ALREADY_VERIFIED');

    const body = requestSchema.parse(await readJson(req));

    const open = await prisma.verificationRequest.findFirst({
      where: { userId: user.id, status: 'PENDING' }
    });
    if (open) throw new ApiError(409, 'لديك طلب قيد المراجعة بالفعل', 'REQUEST_PENDING');

    // Creates the request and takes the fee in one transaction.
    const created = await submitVerificationRequest(user.id, {
      reason: body.reason,
      proofUrl: body.proofUrl ? body.proofUrl : null
    });
    await alertAdmins({
      kind: 'VERIFICATION',
      title: `طلب توثيق جديد من @${user.username}`,
      body: body.reason.slice(0, 200),
      link: '/admin/verifications',
      excludeUserIds: [user.id]
    });

    return ok({ request: created }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
