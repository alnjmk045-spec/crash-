import { z } from 'zod';
import { prisma } from './db';
import { ApiError } from './http';

/**
 * Time-boxed contests.
 *
 * An admin opens a contest with a date window and a prize for the top N
 * members. The board is computed from the points ledger for that window only,
 * so the contest emits no points, never touches the redeem/payout routes, and
 * leaves no permanent leaderboard behind: when the window ends the board is
 * frozen at those dates and nothing else is shown.
 *
 * Admin adjustments are excluded from the ranking so a prize can never be
 * handed to someone by crediting their balance, and the owner account is
 * filtered out so it cannot top its own contest.
 */

export const contestFields = z
  .object({
    title: z.string().trim().min(5, 'العنوان قصير').max(120),
    description: z.string().trim().max(500).optional().or(z.literal('')),
    prize: z.string().trim().min(2, 'اكتب الجايزة').max(200),
    topN: z.coerce.number().int().min(1).max(10).default(3),
    startsAt: z.string().trim().min(4),
    endsAt: z.string().trim().min(4)
  });

export const contestSchema = z
  .object({
    title: z.string().trim().min(5, 'العنوان قصير').max(120),
    description: z.string().trim().max(500).optional().or(z.literal('')),
    prize: z.string().trim().min(2, 'اكتب الجايزة').max(200),
    topN: z.coerce.number().int().min(1).max(10).default(3),
    startsAt: z.string().trim().min(4),
    endsAt: z.string().trim().min(4)
  })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), {
    message: 'وقت النهاية لازم يكون بعد البداية',
    path: ['endsAt']
  });

export type ContestStatus = 'upcoming' | 'active' | 'ended';

export function contestStatus(c: { startsAt: Date; endsAt: Date }, now = new Date()): ContestStatus {
  if (now < c.startsAt) return 'upcoming';
  if (now >= c.endsAt) return 'ended';
  return 'active';
}

export type ContestEntry = { rank: number; username: string; points: number; isMe: boolean };

export type ContestView = {
  id: string;
  title: string;
  description: string | null;
  prize: string;
  topN: number;
  startsAt: Date;
  endsAt: Date;
  status: ContestStatus;
  entries: ContestEntry[];
  myPoints: number | null;
  myRank: number | null;
};

type Row = { userId: string; username: string; points: number };

async function board(contest: { startsAt: Date; endsAt: Date }) {
  return prisma.$queryRaw<Row[]>`
    SELECT l."userId" AS "userId", u."username" AS username, SUM(l."amount")::int AS points
    FROM "PointsLedger" l
    JOIN "User" u ON u.id = l."userId"
    WHERE l."amount" > 0
      AND l."createdAt" >= ${contest.startsAt}
      AND l."createdAt" < ${contest.endsAt}
      AND l."reason" <> 'ADMIN_ADJUSTMENT'
      AND u."isRoot" = false
    GROUP BY l."userId", u."username"
    ORDER BY points DESC, MIN(l."createdAt") ASC
  `;
}

/** The contest worth showing now: the live one, else the one that just ended, else the next one. */
export async function currentContest() {
  const now = new Date();
  const active = await prisma.contest.findFirst({
    where: { startsAt: { lte: now }, endsAt: { gt: now } },
    orderBy: { startsAt: 'desc' }
  });
  if (active) return active;
  const ended = await prisma.contest.findFirst({ where: { endsAt: { lte: now } }, orderBy: { endsAt: 'desc' } });
  if (ended) return ended;
  return prisma.contest.findFirst({ where: { startsAt: { gt: now } }, orderBy: { startsAt: 'asc' } });
}

export async function contestView(
  contest: {
    id: string;
    title: string;
    description: string | null;
    prize: string;
    topN: number;
    startsAt: Date;
    endsAt: Date;
  },
  viewerId?: string | null
): Promise<ContestView> {
  const rows = await board(contest);
  const ranked = rows.map((r, i) => ({
    rank: i + 1,
    username: r.username,
    points: Number(r.points),
    isMe: !!viewerId && r.userId === viewerId
  }));
  const mine = viewerId ? ranked.find((r) => r.isMe) : undefined;
  return {
    id: contest.id,
    title: contest.title,
    description: contest.description,
    prize: contest.prize,
    topN: contest.topN,
    startsAt: contest.startsAt,
    endsAt: contest.endsAt,
    status: contestStatus(contest),
    entries: ranked.slice(0, contest.topN).map(({ rank, username, points, isMe }) => ({ rank, username, points, isMe })),
    myPoints: mine ? mine.points : null,
    myRank: mine ? mine.rank : null
  };
}

export async function createContest(input: z.infer<typeof contestSchema>, createdBy?: string) {
  const body = contestSchema.parse(input);
  const startsAt = new Date(body.startsAt);
  const endsAt = new Date(body.endsAt);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    throw new ApiError(400, 'التاريخ غير صحيح.', 'BAD_DATE');
  }
  return prisma.contest.create({
    data: {
      title: body.title,
      description: body.description ? body.description : null,
      prize: body.prize,
      topN: body.topN,
      startsAt,
      endsAt,
      createdBy: createdBy ?? null
    }
  });
}

export async function updateContest(id: string, input: Partial<z.infer<typeof contestFields>>) {
  const data: Record<string, unknown> = {};
  if (input.title !== undefined) data.title = input.title;
  if (input.description !== undefined) data.description = input.description ? input.description : null;
  if (input.prize !== undefined) data.prize = input.prize;
  if (input.topN !== undefined) data.topN = Number(input.topN);
  if (input.startsAt) data.startsAt = new Date(input.startsAt);
  if (input.endsAt) data.endsAt = new Date(input.endsAt);
  return prisma.contest.update({ where: { id }, data });
}

/** Close a contest now: the window ends at this moment, so the board freezes as it stands. */
export async function closeContest(id: string) {
  return prisma.contest.update({ where: { id }, data: { endsAt: new Date() } });
}
