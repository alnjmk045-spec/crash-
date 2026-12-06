import { prisma } from '@/lib/db';
import { requireUser, getCurrentUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { z } from 'zod';
import { PLANS, PAYMENT_METHODS, priceFor, getMembership, expireStaleSubscriptions } from '@/lib/membership';
import { getSettings } from '@/lib/settings';

/** Attaches the admin-configured payee details to each payment method. */
function methodsWithPayee(s: {
  vodafoneCashNumber: string;
  instapayHandle: string;
  bankDetails: string;
  paypalEmail: string;
}) {
  return PAYMENT_METHODS.map((m) => {
    const payee =
      m.id === 'VODAFONE_CASH' ? s.vodafoneCashNumber
      : m.id === 'INSTAPAY' ? s.instapayHandle
      : m.id === 'BANK_TRANSFER' ? s.bankDetails
      : s.paypalEmail;
    return { ...m, payee: payee || null };
  });
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Plans, payment methods and the caller's current membership. */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      // Visitors can see the plans and prices. Payee details and orders need an account.
      return ok({
        signedIn: false,
        plans: PLANS,
        methods: PAYMENT_METHODS.map((m) => ({ ...m, payee: null })),
        membership: { tier: 'FREE', active: false, endsAt: null, multiplier: 1, badge: null },
        orders: []
      });
    }
    await expireStaleSubscriptions().catch(() => null);

    const membership = await getMembership(user.id);
    const settings = await getSettings();
    const orders = await prisma.paymentOrder.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    return ok({
      signedIn: true,
      plans: PLANS,
      methods: methodsWithPayee(settings),
      membership,
      orders: orders.map((o) => ({
        id: o.id,
        tier: o.tier,
        months: o.months,
        amountCents: o.amountCents,
        currency: o.currency,
        method: o.method,
        status: o.status,
        createdAt: o.createdAt
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

const schema = z.object({
  tier: z.enum(['PRO', 'ELITE']),
  months: z.number().int().min(1).max(12).default(1),
  method: z.enum(['VODAFONE_CASH', 'INSTAPAY', 'BANK_TRANSFER', 'PAYPAL']),
  reference: z.string().trim().min(3).max(80),
  note: z.string().trim().max(300).optional()
});

/**
 * Creates a payment order the buyer claims to have paid.
 *
 * Nothing is activated here: the order sits in AWAITING_REVIEW until an admin
 * confirms the transfer actually landed. That is what keeps a screenshot from
 * buying a free membership.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`membership:${user.id}`, 10, 3600);
    const body = schema.parse(await readJson(req));

    // One open order at a time keeps the review queue honest.
    const open = await prisma.paymentOrder.findFirst({
      where: { userId: user.id, status: { in: ['PENDING', 'AWAITING_REVIEW'] } }
    });
    if (open) {
      throw new ApiError(409, 'عندك طلب دفع قيد المراجعة بالفعل. استنى الموافقة أو كلّم الدعم.', 'ORDER_PENDING');
    }

    const amountCents = priceFor(body.tier, body.months) * 100;

    const order = await prisma.paymentOrder.create({
      data: {
        userId: user.id,
        tier: body.tier,
        months: body.months,
        amountCents,
        currency: 'EGP',
        method: body.method,
        status: 'AWAITING_REVIEW',
        reference: body.reference,
        note: body.note
      }
    });

    return ok({ order: { id: order.id, status: order.status, amountCents } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
