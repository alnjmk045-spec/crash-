import type { Task, TaskMetric } from '@prisma/client';
import { prisma } from './db';
import { ApiError } from './http';
import { awardPoints } from './points';
import { sponsorBadge } from './task-sponsor';
import { cairoDayStart } from './command/range';

/**
 * Tasks & missions (points only).
 *
 * Progress is computed on the server from real activity inside the task's
 * period; the client never reports progress. A claim is stored once per
 * (task, user, period) and the points go through the normal ledger with an
 * idempotency key, so double claims are impossible even under races.
 */

export const DEFAULT_TASKS: Array<
  Pick<Task, 'code' | 'kind' | 'metric' | 'titleAr' | 'titleEn' | 'descriptionAr' | 'descriptionEn' | 'icon' | 'target' | 'rewardPoints' | 'sortOrder'>
> = [
  { code: 'daily-login', kind: 'DAILY', metric: 'DAILY_LOGIN', titleAr: 'سجّل دخولك النهارده', titleEn: 'Log in today', descriptionAr: 'ادخل المنصة مرة كل يوم.', descriptionEn: 'Open the platform once a day.', icon: '📅', target: 1, rewardPoints: 5, sortOrder: 10 },
  { code: 'daily-watch-3', kind: 'DAILY', metric: 'WATCH_VIDEOS', titleAr: 'شاهد 3 فيديوهات', titleEn: 'Watch 3 videos', descriptionAr: 'شاهد 3 فيديوهات مؤهلة في الشورتس.', descriptionEn: 'Watch 3 qualifying shorts.', icon: '🎬', target: 3, rewardPoints: 10, sortOrder: 20 },
  { code: 'daily-like-5', kind: 'DAILY', metric: 'LIKE_VIDEOS', titleAr: 'اعمل 5 إعجابات', titleEn: 'Like 5 videos', descriptionAr: 'ادعم صنّاع المحتوى بـ 5 إعجابات.', descriptionEn: 'Support creators with 5 likes.', icon: '❤️', target: 5, rewardPoints: 8, sortOrder: 30 },
  { code: 'daily-comment-2', kind: 'DAILY', metric: 'COMMENT_VIDEOS', titleAr: 'اكتب تعليقين', titleEn: 'Write 2 comments', descriptionAr: 'شارك رأيك في تعليقين.', descriptionEn: 'Share your thoughts in 2 comments.', icon: '💬', target: 2, rewardPoints: 8, sortOrder: 40 },
  { code: 'daily-games-2', kind: 'DAILY', metric: 'PLAY_GAMES', titleAr: 'العب لعبتين', titleEn: 'Play 2 games', descriptionAr: 'أكمل لعبتين من قسم الألعاب.', descriptionEn: 'Finish 2 games from the Games section.', icon: '🎮', target: 2, rewardPoints: 12, sortOrder: 50 },
  { code: 'daily-ad-1', kind: 'DAILY', metric: 'WATCH_REWARDED_ADS', titleAr: 'شاهد إعلان مكافأة', titleEn: 'Watch a rewarded ad', descriptionAr: 'شاهد إعلانًا مكافئًا واحدًا.', descriptionEn: 'Watch one rewarded ad.', icon: '📺', target: 1, rewardPoints: 6, sortOrder: 70 },
  { code: 'weekly-watch-25', kind: 'WEEKLY', metric: 'WATCH_VIDEOS', titleAr: 'شاهد 25 فيديو الأسبوع ده', titleEn: 'Watch 25 videos this week', descriptionAr: 'بتتجدد كل اثنين.', descriptionEn: 'Resets every Monday.', icon: '🗓️', target: 25, rewardPoints: 40, sortOrder: 80 },
  { code: 'weekly-games-10', kind: 'WEEKLY', metric: 'PLAY_GAMES', titleAr: 'العب 10 ألعاب الأسبوع ده', titleEn: 'Play 10 games this week', descriptionAr: 'بتتجدد كل اثنين.', descriptionEn: 'Resets every Monday.', icon: '🏆', target: 10, rewardPoints: 50, sortOrder: 85 },
  { code: 'once-publish', kind: 'ONE_TIME', metric: 'PUBLISH_VIDEO', titleAr: 'انشر أول فيديو', titleEn: 'Publish your first video', descriptionAr: 'ارفع وانشر فيديو واحد.', descriptionEn: 'Upload and publish one video.', icon: '🚀', target: 1, rewardPoints: 50, sortOrder: 100 },
  { code: 'once-follow-3', kind: 'ONE_TIME', metric: 'FOLLOW_USERS', titleAr: 'تابع 3 صنّاع', titleEn: 'Follow 3 creators', descriptionAr: 'تابع 3 حسابات.', descriptionEn: 'Follow 3 accounts.', icon: '➕', target: 3, rewardPoints: 20, sortOrder: 110 },
  { code: 'once-invite-1', kind: 'ONE_TIME', metric: 'INVITE_FRIENDS', titleAr: 'ادعُ صديقًا', titleEn: 'Invite a friend', descriptionAr: 'سجّل صديق بكود الدعوة بتاعك.', descriptionEn: 'Get a friend to sign up with your code.', icon: '🎁', target: 1, rewardPoints: 30, sortOrder: 120 }
];

/** Creates the starter tasks the first time the table is empty. */
export async function ensureDefaultTasks() {
  const count = await prisma.task.count();
  if (count === 0) {
    await prisma.task.createMany({ data: DEFAULT_TASKS, skipDuplicates: true });
    return;
  }
  // Existing installs: add the starter weekly tasks once, if no weekly task exists yet.
  const weekly = await prisma.task.count({ where: { kind: 'WEEKLY' } });
  if (weekly === 0) {
    await prisma.task.createMany({ data: DEFAULT_TASKS.filter((t) => t.kind === 'WEEKLY'), skipDuplicates: true });
  }
}

/** The Cairo calendar day as YYYY-MM-DD. The platform's day is the Cairo day. */
export function cairoDay(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The UTC day, for callers that key on UTC. Tasks do not use it any more. */
export function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Monday 00:00 Cairo of the week containing `now`.
 *
 * The Monday is picked from the Cairo calendar date, then its midnight is read
 * from a probe inside that day, so a week that straddles Egypt's DST change
 * still starts at 00:00 Cairo rather than an hour off.
 */
export function weekStart(now = new Date()): Date {
  const [y, m, d] = cairoDay(now).split('-').map(Number);
  const back = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Mon=0 … Sun=6
  const monday = new Date(Date.UTC(y, m - 1, d - back));
  const probe = new Date(Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate(), 12));
  return cairoDayStart(probe);
}

export function periodKeyFor(task: Pick<Task, 'kind'>, now = new Date()): string {
  if (task.kind === 'DAILY') return cairoDay(now);
  if (task.kind === 'WEEKLY') return cairoDay(weekStart(now));
  return 'once';
}

/**
 * Start of the window in which activity counts toward a task: Cairo midnight for
 * a daily task, Cairo Monday midnight for a weekly one. A member in Alexandria
 * sees the task reset when their own day turns, which is what the screen says.
 */
export function windowStart(task: Pick<Task, 'kind' | 'startsAt'>, now = new Date()): Date | null {
  if (task.kind === 'DAILY') return cairoDayStart(now);
  if (task.kind === 'WEEKLY') return weekStart(now);
  return task.startsAt ?? null; // SPECIAL: from startsAt; ONE_TIME: all time
}

export function isLive(task: Pick<Task, 'active' | 'startsAt' | 'endsAt'>, now = new Date()): boolean {
  if (!task.active) return false;
  if (task.startsAt && task.startsAt > now) return false;
  if (task.endsAt && task.endsAt < now) return false;
  return true;
}

export async function countMetric(userId: string, metric: TaskMetric, since: Date | null): Promise<number> {
  const created = since ? { gte: since } : undefined;
  switch (metric) {
    case 'DAILY_LOGIN': {
      const u = await prisma.user.findUnique({ where: { id: userId }, select: { lastLoginAt: true } });
      return u?.lastLoginAt && (!since || u.lastLoginAt >= since) ? 1 : 0;
    }
    case 'WATCH_VIDEOS':
      return prisma.viewEvent.count({ where: { userId, qualified: true, createdAt: created } });
    case 'LIKE_VIDEOS':
      return prisma.like.count({ where: { userId, createdAt: created } });
    case 'COMMENT_VIDEOS':
      return prisma.comment.count({ where: { userId, createdAt: created } });
    case 'PUBLISH_VIDEO':
      return prisma.video.count({ where: { authorId: userId, status: 'PUBLISHED', createdAt: created } });
    case 'FOLLOW_USERS':
      return prisma.follow.count({ where: { followerId: userId, createdAt: created } });
    case 'PLAY_GAMES':
      return prisma.gameSession.count({ where: { userId, status: 'SUBMITTED', createdAt: created } });
    case 'WATCH_REWARDED_ADS':
      return prisma.adRewardClaim.count({ where: { userId, createdAt: created } });
    case 'INVITE_FRIENDS':
      return prisma.user.count({ where: { referredById: userId, createdAt: created } });
  }
}

export type TaskView = {
  id: string;
  code: string;
  kind: Task['kind'];
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  icon: string;
  target: number;
  rewardPoints: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  endsAt: Date | null;
};

export async function listTasksFor(userId: string): Promise<TaskView[]> {
  await ensureDefaultTasks();
  const now = new Date();
  const tasks = (await prisma.task.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] })).filter((t) =>
    isLive(t, now)
  );
  const claims = await prisma.taskClaim.findMany({
    where: { userId, taskId: { in: tasks.map((t) => t.id) } },
    select: { taskId: true, periodKey: true }
  });
  const claimed = new Set(claims.map((c) => `${c.taskId}:${c.periodKey}`));

  return Promise.all(
    tasks.map(async (t) => {
      const raw = await countMetric(userId, t.metric, windowStart(t, now));
      const progress = Math.min(raw, t.target);
      return {
        id: t.id,
        code: t.code,
        kind: t.kind,
        titleAr: t.titleAr,
        titleEn: t.titleEn,
        descriptionAr: t.descriptionAr,
        descriptionEn: t.descriptionEn,
        icon: t.icon,
        target: t.target,
        rewardPoints: t.rewardPoints,
        progress,
        completed: raw >= t.target,
        claimed: claimed.has(`${t.id}:${periodKeyFor(t, now)}`),
        endsAt: t.endsAt,
        sponsor: sponsorBadge(t)
      };
    })
  );
}

export async function claimTask(userId: string, taskId: string) {
  const now = new Date();
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task || !isLive(task, now)) throw new ApiError(404, 'المهمة غير متاحة.', 'TASK_UNAVAILABLE');

  const progress = await countMetric(userId, task.metric, windowStart(task, now));
  if (progress < task.target) throw new ApiError(400, 'لسه ما خلصتش المهمة.', 'TASK_INCOMPLETE');

  const periodKey = periodKeyFor(task, now);
  try {
    // The unique (task, user, period) row is the lock: only one claim can ever insert.
    await prisma.taskClaim.create({
      data: { taskId: task.id, userId, periodKey, pointsAwarded: task.rewardPoints }
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') {
      throw new ApiError(409, 'استلمت مكافأة المهمة دي بالفعل.', 'TASK_ALREADY_CLAIMED');
    }
    throw e;
  }
  const res = await awardPoints({
    userId,
    amount: task.rewardPoints,
    reason: 'TASK_REWARD',
    refType: 'task',
    refId: task.id,
    note: task.code,
    idempotencyKey: `task:${task.id}:${userId}:${periodKey}`
  });
  return { points: res.amount, taskId: task.id };
}
