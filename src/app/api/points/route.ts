import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { pointsToNextLevel, pointsToEgp, POINTS_PER_EGP, MIN_REDEEM_POINTS } from '@/lib/points';
import { FRAMES, unlockedFrameCodes } from '@/lib/frames';
import { ensureAchievementDefs, syncMilestoneAchievements } from '@/lib/achievements';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    await ensureAchievementDefs().catch(() => {});
    await syncMilestoneAchievements(user.id).catch(() => {});
    const [ledger, achievements, purchased] = await Promise.all([
      prisma.pointsLedger.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.userAchievement.findMany({
        where: { userId: user.id },
        include: { achievement: true },
        orderBy: { unlockedAt: 'desc' }
      }),
      prisma.userItem.findMany({
        where: { userId: user.id, item: { kind: 'FRAME' } },
        select: { item: { select: { code: true } } }
      })
    ]);
    const unlockedSet = new Set(achievements.map((a) => a.achievement.code));
    const unlockedFrames = unlockedFrameCodes(
      { pointsBalance: user.pointsBalance, role: user.role, isRoot: user.isRoot },
      unlockedSet,
      new Set(purchased.map((p) => p.item.code))
    );
    return ok({
      balance: user.pointsBalance,
      equippedFrame: user.equippedFrame,
      frames: FRAMES.map((f) => ({
        code: f.code,
        nameAr: f.nameAr,
        nameEn: f.nameEn,
        ring: f.ring,
        unlockHintAr: f.unlockHintAr,
        unlockHintEn: f.unlockHintEn,
        unlocked: unlockedFrames.includes(f.code)
      })),
      level: pointsToNextLevel(user.pointsBalance),
      ledger,
      achievements,
      egpValue: pointsToEgp(user.pointsBalance),
      pointsPerEgp: POINTS_PER_EGP,
      minRedeemPoints: MIN_REDEEM_POINTS,
      disclaimer: `كل ${POINTS_PER_EGP} نقطة = 1.00 ج.م · الحد الأدنى للتحويل ${MIN_REDEEM_POINTS.toLocaleString('en-US')} نقطة (${pointsToEgp(MIN_REDEEM_POINTS).toFixed(2)} ج.م)`,
      disclaimerEn: `Every ${POINTS_PER_EGP} points = EGP 1.00 · Minimum conversion ${MIN_REDEEM_POINTS.toLocaleString('en-US')} points (EGP ${pointsToEgp(MIN_REDEEM_POINTS).toFixed(2)})`
    });
  } catch (e) {
    return handleError(e);
  }
}
