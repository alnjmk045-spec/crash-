import { z } from 'zod';
import { prisma } from './db';
import { ApiError } from './http';

/**
 * Polls and surveys. One vote per member per poll; results are public.
 *
 * A vote pays a small points reward, and small is the point: points convert to
 * money (100 points = 1 EGP), so a vote worth hundreds of points is a payout
 * anyone can drain by voting in a loop. Kareem's decision (2026-12-27): a vote
 * pays single-digit points, so the default is 5 and the `poll.reward` setting
 * cannot be set above POLL_REWARD_MAX however it is written. It is one grant
 * per member per poll, made through the points ledger with an idempotency key,
 * and paid at face value: the earn multiplier never applies, so a poll reward
 * can never be multiplied by a paid membership.
 */

export const DEFAULT_POLL_REWARD = 5;
/** Hard ceiling on a single vote reward, whatever the setting says. */
export const POLL_REWARD_MAX = 9;

/** Points paid for a vote, from the `poll.reward` setting (0 disables it). */
export async function pollReward(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key: 'poll.reward' } }).catch(() => null);
  if (!row) return DEFAULT_POLL_REWARD;
  const n = Number(row.value);
  if (!Number.isFinite(n) || n < 0) return DEFAULT_POLL_REWARD;
  return Math.min(Math.round(n), POLL_REWARD_MAX);
}

export const pollSchema = z.object({
  question: z.string().trim().min(5, 'السؤال قصير').max(160),
  options: z.array(z.string().trim().min(1).max(80)).min(2, 'لازم اختيارين على الأقل').max(6, '6 اختيارات كحد أقصى'),
  endsAt: z.string().trim().optional().or(z.literal(''))
});

export type PollView = {
  id: string;
  question: string;
  options: string[];
  counts: number[];
  total: number;
  endsAt: Date | null;
  myVote: number | null;
};

export async function listPolls(userId?: string | null): Promise<PollView[]> {
  const now = new Date();
  const polls = await prisma.poll.findMany({
    where: { active: true, OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
    orderBy: { createdAt: 'desc' },
    take: 30,
    include: { votes: { select: { choice: true, userId: true } } }
  });
  return polls.map((p) => {
    const options = Array.isArray(p.options) ? (p.options as string[]) : [];
    const counts = options.map((_, i) => p.votes.filter((v) => v.choice === i).length);
    const mine = userId ? p.votes.find((v) => v.userId === userId) : null;
    return {
      id: p.id,
      question: p.question,
      options,
      counts,
      total: p.votes.length,
      endsAt: p.endsAt,
      myVote: mine ? mine.choice : null
    };
  });
}

export async function votePoll(userId: string, pollId: string, choice: number) {
  const poll = await prisma.poll.findUnique({ where: { id: pollId } });
  if (!poll || !poll.active) throw new ApiError(404, 'الاستطلاع مش متاح.', 'POLL_UNAVAILABLE');
  if (poll.endsAt && poll.endsAt < new Date()) throw new ApiError(410, 'الاستطلاع انتهى.', 'POLL_ENDED');
  const options = Array.isArray(poll.options) ? (poll.options as string[]) : [];
  if (!Number.isInteger(choice) || choice < 0 || choice >= options.length) {
    throw new ApiError(400, 'اختيار غير صحيح.', 'BAD_CHOICE');
  }
  try {
    await prisma.pollVote.create({ data: { pollId, userId, choice } });
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') throw new ApiError(409, 'صوّتت في الاستطلاع ده بالفعل.', 'ALREADY_VOTED');
    throw e;
  }

  // One reward per member per poll. The idempotency key is the second guard:
  // even if two requests race past the unique vote row, the ledger pays once.
  const reward = await pollReward();
  let awarded = 0;
  if (reward > 0) {
    const { awardPoints } = await import('./points');
    const result = await awardPoints({
      userId,
      amount: reward,
      reason: 'POLL_REWARD',
      refType: 'poll',
      refId: pollId,
      note: 'مكافأة تصويت',
      idempotencyKey: `poll:${pollId}:${userId}`
    }).catch(() => null);
    if (result && !result.duplicate) awarded = reward;
  }
  return { ok: true, awarded };
}
