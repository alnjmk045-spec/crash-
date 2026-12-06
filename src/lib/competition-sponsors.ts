import { prisma } from './db';
import { ApiError } from './http';

/**
 * Merchant-sponsored competitions.
 *
 * A merchant puts points behind an existing competition and their brand rides
 * it. The points leave the merchant's balance into the competition's prize pool
 * and the sponsor row records how much. Points only: no EGP, no wallet, no
 * casino table is read or written here.
 */

/** Smallest sponsorship we accept, in points. */
export const MIN_SPONSOR_POINTS = 5_000;

/** Largest, so one merchant cannot corner a competition. */
export const MAX_SPONSOR_POINTS = 500_000;

/** How many sponsors one competition can carry. */
export const MAX_SPONSORS_PER_CONTEST = 3;

export function validSponsorAmount(points: number): boolean {
  return Number.isFinite(points) && points >= MIN_SPONSOR_POINTS && points <= MAX_SPONSOR_POINTS;
}

/** Normalises a brand name; null when it is unusable. */
export function cleanBrandName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 60) return null;
  return name;
}

/** Sponsors of one competition, for the contest page to read. */
export async function sponsorsFor(contestId: string) {
  const rows = await prisma.competitionSponsor.findMany({
    where: { contestId, status: 'ACTIVE' },
    orderBy: { pointsCommitted: 'desc' },
    select: { id: true, brandName: true, brandUrl: true, pointsCommitted: true }
  });
  return rows;
}

/** What one competition has behind it in total. */
export async function sponsorPoolFor(contestId: string): Promise<number> {
  const sum = await prisma.competitionSponsor.aggregate({
    where: { contestId, status: 'ACTIVE' },
    _sum: { pointsCommitted: true }
  });
  return sum._sum.pointsCommitted ?? 0;
}

/**
 * Buys a sponsorship. The merchant's points and the sponsor row are written in
 * one transaction, so a sponsorship can never exist unpaid.
 */
export async function sponsorContest(
  sponsorUserId: string,
  input: { contestId: string; brandName: string; brandUrl?: string | null; points: number }
) {
  const brandName = cleanBrandName(input.brandName);
  if (!brandName) throw new ApiError(422, 'اسم البراند لازم يكون بين حرفين و60 حرف.', 'BAD_BRAND');

  const points = Math.floor(input.points);
  if (!validSponsorAmount(points)) {
    throw new ApiError(
      422,
      `الرعاية من ${MIN_SPONSOR_POINTS.toLocaleString('en-US')} لـ ${MAX_SPONSOR_POINTS.toLocaleString('en-US')} نقطة.`,
      'BAD_AMOUNT'
    );
  }

  const contest = await prisma.contest.findUnique({ where: { id: input.contestId }, select: { id: true, endsAt: true } });
  if (!contest) throw new ApiError(404, 'المسابقة مش موجودة.', 'CONTEST_NOT_FOUND');
  if (contest.endsAt <= new Date()) throw new ApiError(409, 'المسابقة دي خلصت.', 'CONTEST_ENDED');

  const existing = await prisma.competitionSponsor.count({ where: { contestId: contest.id, status: 'ACTIVE' } });
  if (existing >= MAX_SPONSORS_PER_CONTEST) {
    throw new ApiError(409, 'المسابقة وصلت للحد الأقصى من الرعاة.', 'CONTEST_FULL');
  }

  return prisma.$transaction(async (tx) => {
    const debited = await tx.user.updateMany({
      where: { id: sponsorUserId, pointsBalance: { gte: points } },
      data: { pointsBalance: { decrement: points } }
    });
    if (debited.count === 0) throw new ApiError(400, 'النقاط مش كافية للرعاية.', 'INSUFFICIENT_POINTS');

    const payer = await tx.user.findUnique({ where: { id: sponsorUserId }, select: { pointsBalance: true } });

    const row = await tx.competitionSponsor.create({
      data: {
        contestId: contest.id,
        sponsorUserId,
        brandName,
        brandUrl: input.brandUrl?.trim() || null,
        pointsCommitted: points
      }
    });

    await tx.pointsLedger.create({
      data: {
        userId: sponsorUserId,
        amount: -points,
        reason: 'COMPETITION_SPONSOR',
        refType: 'competition_sponsor',
        refId: row.id,
        note: `رعاية مسابقة — ${brandName}`,
        idempotencyKey: `sponsor:${row.id}`,
        balanceAfter: payer?.pointsBalance ?? 0
      }
    });

    return { id: row.id, points, balance: payer?.pointsBalance ?? 0 };
  });
}
