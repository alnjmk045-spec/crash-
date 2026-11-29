import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { payoutSchema } from '@/lib/validation';
import { earningsSummary, availableCents, isPayoutsEnabled } from '@/lib/earnings';
import { getSettings } from '@/lib/settings';
import { alertAdmins, egp } from '@/lib/admin-alerts';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const settings = await getSettings();

    // Operational kill-switch only (PAYOUTS_ENABLED=false).
    if (!isPayoutsEnabled() || !settings.payoutsEnabled) {
      throw new ApiError(403, 'السحب غير متاح حاليًا، جرّب لاحقًا.', 'PAYOUTS_DISABLED');
    }

    const body = payoutSchema.parse(await readJson(req));
    if (body.amountCents < settings.minPayoutCents) {
      throw new ApiError(422, `الحد الأدنى للسحب ${settings.minPayoutCents / 100} جنيه`, 'BELOW_MINIMUM');
    }
    const summary = await earningsSummary(user.id);
    const available = await availableCents(user.id);
    if (body.amountCents > available) {
      throw new ApiError(
        422,
        summary.payableCents > available
          ? 'المبلغ يتجاوز الأرباح المتاحة (لديك طلب صرف قيد المعالجة)'
          : 'المبلغ يتجاوز الأرباح القابلة للصرف',
        'INSUFFICIENT_PAYABLE'
      );
    }
    const pending = await prisma.payout.count({
      where: { userId: user.id, status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } }
    });
    if (pending > 0) throw new ApiError(409, 'لديك طلب صرف قيد المعالجة', 'PAYOUT_PENDING');

    const payout = await prisma.payout.create({
      data: {
        userId: user.id,
        amountCents: body.amountCents,
        currency: 'EGP',
        method: body.method,
        reference: body.reference,
        note: body.note
      }
    });
    // Tell the owner and the finance team immediately — a withdrawal request
    // is money leaving the platform and must never sit unnoticed.
    await alertAdmins({
      kind: 'PAYOUT',
      title: `طلب سحب جديد من @${user.username} — ${egp(payout.amountCents)}`,
      body: [
        `الوسيلة: ${body.method || 'غير محددة'}`,
        body.reference ? `المرجع: ${body.reference}` : '',
        body.note ? `ملاحظة: ${body.note}` : '',
        `الرصيد المتاح بعد الطلب: ${egp(available - payout.amountCents)}`
      ]
        .filter(Boolean)
        .join(' · '),
      link: '/admin/payouts',
      excludeUserIds: [user.id]
    });

    return ok({ payout }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
