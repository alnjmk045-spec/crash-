import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { MIN_REDEEM_POINTS, POINTS_PER_EGP, pointsToEgp } from '@/lib/points';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  points: z.number().int().positive()
});

/**
 * WHY THE CLUB WALLET AND THIS BALANCE STAY APART
 *
 * The only balance this route reads is `user.pointsBalance`, and it has no
 * idea where a point came from. The Club (casino and its games) keeps its own
 * wallet (balance / locked / currency) and moves it only through
 * /api/club/*, so nothing won there can reach this conversion, and no path
 * moves points into the Club wallet. Keep it that way: the moment a Club win
 * lands in pointsBalance, or points can be pushed into the Club wallet, a
 * member can turn a real-money purchase into a withdrawable balance through
 * the tables. If either wallet needs to change, this note is the reason it
 * cannot change alone.
 *
 * Converts in-app points into real, withdrawable earnings.
 *
 * 100 points = 1 EGP, so `amountCents === points`. The points leave the
 * balance immediately and land in the earnings ledger as PAYABLE, which the
 * existing payout flow (admin-approved, manual transfer) can pay out.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`redeem:${user.id}`, 10, 3600);

    const { points } = schema.parse(await readJson(req));

    if (points < MIN_REDEEM_POINTS) {
      throw new ApiError(
        422,
        `الحد الأدنى للتحويل ${MIN_REDEEM_POINTS.toLocaleString('en-US')} نقطة (${pointsToEgp(
          MIN_REDEEM_POINTS
        )} جنيه)`,
        'BELOW_MINIMUM'
      );
    }

    const fresh = await prisma.user.findUnique({
      where: { id: user.id },
      select: { pointsBalance: true }
    });
    if (!fresh || fresh.pointsBalance < points) {
      throw new ApiError(422, 'النقاط غير كافية', 'INSUFFICIENT_POINTS');
    }

    const egp = pointsToEgp(points);
    const amountCents = Math.round(points * (100 / POINTS_PER_EGP));

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: user.id },
        data: { pointsBalance: { decrement: points } },
        select: { pointsBalance: true }
      });

      await tx.pointsLedger.create({
        data: {
          userId: user.id,
          amount: -points,
          reason: 'REDEMPTION',
          refType: 'earnings',
          note: `تحويل ${points} نقطة إلى ${egp} جنيه`,
          balanceAfter: updated.pointsBalance
        }
      });

      const earning = await tx.earningsLedger.create({
        data: {
          userId: user.id,
          amountCents,
          currency: 'EGP',
          reason: 'ADJUSTMENT',
          status: 'PAYABLE',
          refType: 'points_redemption',
          note: `تحويل ${points} نقطة (${egp} جنيه)`,
          idempotencyKey: `redeem:${user.id}:${Date.now()}`
        }
      });

      return { balance: updated.pointsBalance, earning };
    });

    return ok(
      {
        pointsBalance: result.balance,
        creditedCents: amountCents,
        creditedEgp: egp,
        earningId: result.earning.id
      },
      { status: 201 }
    );
  } catch (e) {
    return handleError(e);
  }
}
