import { z } from 'zod';
import { prisma } from './db';
import { ApiError } from './http';

/** Polls and surveys. One vote per member per poll; results are public. */

export const pollSchema = z.object({
  question: z.string().trim().min(5, 'السؤال قصير').max(160),
  options: z.array(z.string().trim().min(1).max(80)).min(2, 'لازم اختيارين على الأقل').max(6, '٦ اختيارات كحد أقصى'),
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
  return { ok: true };
}
