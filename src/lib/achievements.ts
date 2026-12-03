import { prisma } from './db';

/**
 * Achievement catalog sync + activity-based unlocks.
 *
 * The four original game achievements unlock from the game submit route
 * (points included, unchanged). The milestones added here are cosmetic-only:
 * they unlock profile badges and avatar frames, never points, so the points
 * economy is untouched.
 */

export type AchievementDef = {
  code: string;
  titleAr: string;
  titleEn: string;
  description: string;
  icon: string;
  points: number;
};

export const MILESTONE_DEFS: AchievementDef[] = [
  {
    code: 'first_upload',
    titleAr: 'أول فيديو',
    titleEn: 'First Upload',
    description: 'انشر أول فيديو لك على المنصة.',
    icon: '🎬',
    points: 0
  },
  {
    code: 'creator_10',
    titleAr: 'صانع محتوى',
    titleEn: 'Creator',
    description: 'انشر 10 فيديوهات.',
    icon: '🎥',
    points: 0
  },
  {
    code: 'veteran_30',
    titleAr: 'مخضرم',
    titleEn: 'Veteran',
    description: 'مرّ 30 يوم على انضمامك للمنصة.',
    icon: '📅',
    points: 0
  }
];

/** Upsert the milestone definitions (idempotent, safe on every request). */
export async function ensureAchievementDefs() {
  for (const d of MILESTONE_DEFS) {
    await prisma.achievement.upsert({
      where: { code: d.code },
      update: { titleAr: d.titleAr, titleEn: d.titleEn, description: d.description, icon: d.icon, points: d.points },
      create: { ...d, threshold: 0 }
    });
  }
}

/**
 * Unlock any milestone achievements the user's activity already satisfies.
 * Idempotent via the (userId, achievementId) unique key. No points awarded.
 */
export async function syncMilestoneAchievements(userId: string) {
  const [videoCount, user] = await Promise.all([
    prisma.video.count({ where: { authorId: userId } }),
    prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } })
  ]);
  if (!user) return [];

  const met: Record<string, boolean> = {
    first_upload: videoCount >= 1,
    creator_10: videoCount >= 10,
    veteran_30: Date.now() - user.createdAt.getTime() >= 30 * 24 * 3600_000
  };

  const defs = await prisma.achievement.findMany({ where: { code: { in: MILESTONE_DEFS.map((d) => d.code) } } });
  const unlocked: string[] = [];
  for (const a of defs) {
    if (!met[a.code]) continue;
    try {
      await prisma.userAchievement.create({ data: { userId, achievementId: a.id } });
      unlocked.push(a.code);
    } catch {
      /* already unlocked */
    }
  }
  return unlocked;
}
