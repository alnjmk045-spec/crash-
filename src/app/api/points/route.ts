import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { pointsToNextLevel, pointsToEgp, POINTS_PER_EGP, MIN_REDEEM_POINTS } from '@/lib/points';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const [ledger, achievements] = await Promise.all([
      prisma.pointsLedger.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.userAchievement.findMany({
        where: { userId: user.id },
        include: { achievement: true },
        orderBy: { unlockedAt: 'desc' }
      })
    ]);
    return ok({
      balance: user.pointsBalance,
      level: pointsToNextLevel(user.pointsBalance),
      ledger,
      achievements,
      egpValue: pointsToEgp(user.pointsBalance),
      pointsPerEgp: POINTS_PER_EGP,
      minRedeemPoints: MIN_REDEEM_POINTS,
      disclaimer: `كل ${POINTS_PER_EGP} نقطة = 1 جنيه. الحد الأدنى للتحويل ${MIN_REDEEM_POINTS.toLocaleString('en-US')} نقطة (${pointsToEgp(MIN_REDEEM_POINTS)} جنيه).`
    });
  } catch (e) {
    return handleError(e);
  }
}
