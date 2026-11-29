import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';
import { claimDailyBonus } from '@/lib/casino';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const user = await requireUser();
    const result = await claimDailyBonus(user.id);
    const fresh = await prisma.user.findUnique({ where: { id: user.id }, select: { pointsBalance: true } });
    return ok({ ...result, balance: fresh?.pointsBalance ?? user.pointsBalance });
  } catch (e) {
    return handleError(e);
  }
}
