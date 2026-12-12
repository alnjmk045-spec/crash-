import { prisma } from './db';
import { ApiError } from './http';
import { awardPoints } from './points';
import { cairoDay, listTasksFor } from './tasks';

/**
 * The daily challenge: finish N daily tasks today and collect one bonus.
 *
 * It reuses the task system as the source of truth (a task counts once it is
 * claimed) and pays through the normal points ledger with a per-day
 * idempotency key, so a second claim the same day is impossible.
 */
const DEFAULT_REQUIRED = 3;
const DEFAULT_REWARD = 25;

async function config(): Promise<{ required: number; reward: number }> {
  const rows = await prisma.setting.findMany({ where: { key: { in: ['challenge.required', 'challenge.reward'] } } });
  const read = (key: string) => {
    const row = rows.find((r) => r.key === key);
    const n = Number(row?.value);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  };
  return {
    required: read('challenge.required') ?? DEFAULT_REQUIRED,
    reward: read('challenge.reward') ?? DEFAULT_REWARD
  };
}

export type DailyChallengeView = {
  day: string;
  required: number;
  reward: number;
  done: number;
  completed: boolean;
  claimed: boolean;
  remaining: number;
};

export async function dailyChallenge(userId: string): Promise<DailyChallengeView> {
  const { required, reward } = await config();
  const day = cairoDay();
  const tasks = (await listTasksFor(userId)).filter((t) => t.kind === 'DAILY');
  const done = tasks.filter((t) => t.claimed).length;
  const claimed = Boolean(
    await prisma.pointsLedger.findUnique({ where: { idempotencyKey: `daily-challenge:${userId}:${day}` }, select: { id: true } }).catch(() => null)
  );
  return {
    day,
    required,
    reward,
    done,
    completed: done >= required,
    claimed,
    remaining: Math.max(0, required - done)
  };
}

export async function claimDailyChallenge(userId: string) {
  const view = await dailyChallenge(userId);
  if (!view.completed) throw new ApiError(400, `لسه محتاج تخلص ${view.remaining} مهمة من مهام اليوم.`, 'CHALLENGE_INCOMPLETE');
  if (view.claimed) throw new ApiError(409, 'استلمت مكافأة تحدي اليوم بالفعل.', 'CHALLENGE_ALREADY_CLAIMED');
  const res = await awardPoints({
    userId,
    amount: view.reward,
    reason: 'TASK_REWARD',
    refType: 'daily_challenge',
    refId: view.day,
    note: 'تحدي اليوم',
    idempotencyKey: `daily-challenge:${userId}:${view.day}`
  });
  if (res.duplicate) throw new ApiError(409, 'استلمت مكافأة تحدي اليوم بالفعل.', 'CHALLENGE_ALREADY_CLAIMED');
  return { points: res.amount, day: view.day };
}
