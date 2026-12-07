import { Prisma } from '@prisma/client';
import { prisma } from './db';
import { ApiError } from './http';

/**
 * Private clubs.
 *
 * A club is a group on the platform with monthly dues in points: the platform
 * keeps a share of every payment and the owner receives the rest as points.
 * This is not the casino product — no ClubAccount, ClubWallet, deposit,
 * withdrawal or EGP path is read or written here.
 */

export const DEFAULT_PLATFORM_SHARE_BPS = 2000;
export const MIN_CLUB_PRICE = 100;
export const MAX_CLUB_PRICE = 100_000;
export const MAX_MONTHS = 12;

/**
 * Test and demo accounts must never appear as a person on a public page: a
 * username like fortressdemo8842 on a club card tells every visitor the place
 * is a fixture. Their clubs still exist and still work; the owner is simply
 * shown as the house.
 */
const DEMO_EMAIL = /(@example\.(com|org|net)|\.example$|\.test$|@fortress\.local$|fortress\.local$)/i;

export function isDemoEmail(email: string | null | undefined): boolean {
  return Boolean(email && DEMO_EMAIL.test(email));
}

export function publicOwnerName(owner: { username: string; email?: string | null }): string {
  return isDemoEmail(owner.email) ? 'فريق فورتريس' : owner.username;
}

/** Splits one payment into the platform's cut and the owner's share. */
export function splitDues(amountPoints: number, shareBps: number) {
  const amount = Math.max(0, Math.floor(amountPoints));
  const bps = Math.min(9000, Math.max(0, Math.floor(shareBps)));
  const platformPoints = Math.floor((amount * bps) / 10_000);
  return { platformPoints, ownerPoints: amount - platformPoints };
}

/** End of a membership period, counted in whole months from `from`. */
export function periodEnd(from: Date, months: number): Date {
  const m = Math.min(MAX_MONTHS, Math.max(1, Math.floor(months)));
  const end = new Date(from.getTime());
  end.setMonth(end.getMonth() + m);
  return end;
}

/**
 * Latin transliteration for Arabic club names, so a slug is always ASCII and
 * survives being pasted into any chat, SMS or browser. The club's display name
 * stays Arabic; only the URL is transliterated.
 */
const ARABIC_LATIN: Record<string, string> = {
  'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ٱ': 'a',
  'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h', 'خ': 'kh',
  'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh',
  'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh',
  'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n',
  'ه': 'h', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ة': 'a', 'ء': '',
  'ئ': 'e', 'ؤ': 'o', 'ﻻ': 'la',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9'
};

/** Strips Arabic diacritics and tatweel, which carry no sound in a URL. */
function stripArabicMarks(text: string): string {
  return text.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
}

/** The latin base of a name: transliterated, lowercased, hyphenated. */
export function slugBase(name: string): string {
  const latin = stripArabicMarks(name)
    .split('')
    .map((ch) => ARABIC_LATIN[ch] ?? ch)
    .join('');
  const base = latin
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return base || 'club';
}

/** A short random suffix, so two clubs with the same name do not collide. */
export function slugSuffix(): string {
  return Math.random().toString(36).slice(2, 6);
}

/** URL-safe, always-ASCII slug from a club name. */
export function slugify(name: string): string {
  return `${slugBase(name)}-${slugSuffix()}`;
}

export function priceForMonths(pricePoints: number, months: number): number {
  const m = Math.min(MAX_MONTHS, Math.max(1, Math.floor(months)));
  return pricePoints * m;
}

export async function listGroups() {
  const groups = await prisma.clubGroup.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { createdAt: 'desc' },
    take: 60,
    include: {
      owner: { select: { username: true, email: true } },
      _count: { select: { members: true } }
    }
  });
  return groups.map((g) => ({
    id: g.id,
    slug: g.slug,
    name: g.name,
    description: g.description,
    owner: publicOwnerName(g.owner),
    pricePoints: g.pricePoints,
    members: g._count.members,
    memberLimit: g.memberLimit
  }));
}

export async function groupBySlug(slug: string) {
  return prisma.clubGroup.findUnique({
    where: { slug },
    include: { owner: { select: { id: true, username: true, email: true } }, _count: { select: { members: true } } }
  });
}

export async function myMemberships(userId: string) {
  return prisma.clubGroupMember.findMany({
    where: { userId, status: 'ACTIVE', expiresAt: { gt: new Date() } },
    include: { group: { select: { slug: true, name: true, pricePoints: true } } },
    orderBy: { expiresAt: 'asc' }
  });
}

export async function createGroup(ownerId: string, input: { name: string; description?: string; pricePoints: number; memberLimit?: number | null }) {
  const name = input.name.trim();
  if (name.length < 3) throw new ApiError(422, 'اسم النادي قصير.', 'BAD_NAME');
  const price = Math.floor(input.pricePoints);
  if (!Number.isFinite(price) || price < MIN_CLUB_PRICE || price > MAX_CLUB_PRICE) {
    throw new ApiError(422, `سعر الاشتراك لازم يكون بين ${MIN_CLUB_PRICE} و${MAX_CLUB_PRICE} نقطة.`, 'BAD_PRICE');
  }
  const owned = await prisma.clubGroup.count({ where: { ownerId } });
  if (owned >= 3) throw new ApiError(409, 'عندك 3 نوادي بالفعل. الحد الأقصى 3.', 'TOO_MANY_CLUBS');

  return prisma.clubGroup.create({
    data: {
      ownerId,
      slug: slugify(name),
      name,
      description: input.description?.trim().slice(0, 400) || null,
      pricePoints: price,
      platformShareBps: DEFAULT_PLATFORM_SHARE_BPS,
      memberLimit: input.memberLimit && input.memberLimit > 0 ? Math.min(10_000, Math.floor(input.memberLimit)) : null
    }
  });
}

export type JoinResult = {
  groupId: string;
  months: number;
  amountPoints: number;
  platformPoints: number;
  ownerPoints: number;
  expiresAt: Date;
  balance: number;
};

/**
 * Pays dues for a club. One transaction: the member's points move, the owner's
 * points land, the payment row is written and the membership is extended, or
 * nothing happens at all.
 */
export async function joinGroup(userId: string, slug: string, months = 1): Promise<JoinResult> {
  const group = await prisma.clubGroup.findUnique({ where: { slug } });
  if (!group || group.status !== 'ACTIVE') throw new ApiError(404, 'النادي مش متاح.', 'GROUP_NOT_FOUND');
  if (group.ownerId === userId) throw new ApiError(409, 'أنت صاحب النادي ده.', 'OWNER_CANNOT_JOIN');

  const m = Math.min(MAX_MONTHS, Math.max(1, Math.floor(months)));
  const amount = priceForMonths(group.pricePoints, m);
  const { platformPoints, ownerPoints } = splitDues(amount, group.platformShareBps);

  const existing = await prisma.clubGroupMember.findUnique({
    where: { groupId_userId: { groupId: group.id, userId } }
  });
  const now = new Date();
  const base = existing && existing.status === 'ACTIVE' && existing.expiresAt > now ? existing.expiresAt : now;
  const expiresAt = periodEnd(base, m);

  if (group.memberLimit) {
    const active = await prisma.clubGroupMember.count({
      where: { groupId: group.id, status: 'ACTIVE', expiresAt: { gt: now } }
    });
    if (!existing && active >= group.memberLimit) throw new ApiError(409, 'النادي وصل للحد الأقصى للأعضاء.', 'CLUB_FULL');
  }

  const idempotencyKey = `club:${group.id}:${userId}:${expiresAt.toISOString()}`;

  try {
    return await prisma.$transaction(async (tx) => {
      const debited = await tx.user.updateMany({
        where: { id: userId, pointsBalance: { gte: amount } },
        data: { pointsBalance: { decrement: amount } }
      });
      if (debited.count === 0) throw new ApiError(400, 'النقاط مش كافية للاشتراك.', 'INSUFFICIENT_POINTS');

      const payer = await tx.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } });
      const balanceAfter = payer?.pointsBalance ?? 0;

      await tx.pointsLedger.create({
        data: {
          userId,
          amount: -amount,
          reason: 'CLUB_DUES',
          refType: 'club_group',
          refId: group.id,
          note: `${group.name} · ${m} شهر`,
          idempotencyKey,
          balanceAfter
        }
      });

      // The owner's share lands in the same transaction, so the split can never
      // half-apply. It is written straight to the ledger, not through awardPoints,
      // because awardPoints opens its own transaction.
      if (ownerPoints > 0) {
        const owner = await tx.user.update({
          where: { id: group.ownerId },
          data: { pointsBalance: { increment: ownerPoints } },
          select: { pointsBalance: true }
        });
        await tx.pointsLedger.create({
          data: {
            userId: group.ownerId,
            amount: ownerPoints,
            reason: 'CLUB_EARN',
            refType: 'club_group',
            refId: group.id,
            note: `حصتك من اشتراك في ${group.name}`,
            idempotencyKey: `club-owner:${idempotencyKey}`,
            balanceAfter: owner.pointsBalance
          }
        });
      }

      await tx.clubGroupMember.upsert({
        where: { groupId_userId: { groupId: group.id, userId } },
        create: { groupId: group.id, userId, status: 'ACTIVE', expiresAt },
        update: { status: 'ACTIVE', expiresAt }
      });

      await tx.clubGroupPayment.create({
        data: {
          groupId: group.id,
          userId,
          months: m,
          amountPoints: amount,
          platformPoints,
          ownerPoints,
          periodStart: now,
          periodEnd: expiresAt,
          idempotencyKey
        }
      });

      return { groupId: group.id, months: m, amountPoints: amount, platformPoints, ownerPoints, expiresAt, balance: balanceAfter };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new ApiError(409, 'الدفعة دي اتسجلت بالفعل.', 'DUPLICATE_PAYMENT');
    }
    throw e;
  }
}

/** Owner view: members, dues collected and what the platform kept. */
export async function groupOwnerStats(groupId: string) {
  const [members, sums] = await Promise.all([
    prisma.clubGroupMember.count({ where: { groupId, status: 'ACTIVE', expiresAt: { gt: new Date() } } }),
    prisma.clubGroupPayment.aggregate({
      where: { groupId },
      _sum: { amountPoints: true, platformPoints: true, ownerPoints: true },
      _count: { _all: true }
    })
  ]);
  return {
    activeMembers: members,
    payments: sums._count._all,
    collectedPoints: sums._sum.amountPoints ?? 0,
    platformPoints: sums._sum.platformPoints ?? 0,
    ownerPoints: sums._sum.ownerPoints ?? 0
  };
}
