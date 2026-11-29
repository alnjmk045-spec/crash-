import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { pointsToNextLevel } from '@/lib/points';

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
      disclaimer: 'النقاط مكافآت داخلية وليست أموالًا ولا تُحوّل إلى رصيد نقدي.'
    });
  } catch (e) {
    return handleError(e);
  }
}
