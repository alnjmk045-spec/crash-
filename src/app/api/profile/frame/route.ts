import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { FRAMES, frameByCode, unlockedFrameCodes } from '@/lib/frames';
import { ensureAchievementDefs, syncMilestoneAchievements } from '@/lib/achievements';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ frame: z.string().max(40).nullable() });

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const { frame } = schema.parse(await readJson(req));

    if (frame === null) {
      await prisma.user.update({ where: { id: user.id }, data: { equippedFrame: null } });
      return ok({ equippedFrame: null });
    }

    if (!frameByCode(frame)) return fail(404, 'الإطار غير موجود', 'FRAME_NOT_FOUND');

    await ensureAchievementDefs();
    await syncMilestoneAchievements(user.id);
    const achievements = await prisma.userAchievement.findMany({
      where: { userId: user.id },
      include: { achievement: { select: { code: true } } }
    });
    const purchased = await prisma.userItem.findMany({
      where: { userId: user.id, item: { kind: 'FRAME' } },
      select: { item: { select: { code: true } } }
    });
    const unlocked = unlockedFrameCodes(
      { pointsBalance: user.pointsBalance, role: user.role, isRoot: user.isRoot },
      new Set(achievements.map((a) => a.achievement.code)),
      new Set(purchased.map((p) => p.item.code))
    );
    if (!unlocked.includes(frame)) {
      return fail(403, 'الإطار ده لسه مقفول', 'FRAME_LOCKED');
    }

    await prisma.user.update({ where: { id: user.id }, data: { equippedFrame: frame } });
    return ok({ equippedFrame: frame });
  } catch (e) {
    return handleError(e);
  }
}
