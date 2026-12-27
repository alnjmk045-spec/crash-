import { randomInt } from 'node:crypto';
import { prisma } from './db';
import { awardPoints } from './points';

/**
 * Referral engine.
 *
 * Growth has to come from people bringing people, not from rows in a table.
 * Every account gets a short code the moment it needs one, and anyone who signs
 * up through that code is permanently attributed to the inviter.
 *
 * Economics (Kareem's decision, 2026-12-27). Points convert to money here (100
 * points = 1 EGP), so an invite reward large enough to be worth farming turns
 * invite links into a cash machine: a handful of accounts, each paying 1,000
 * points, is 10 EGP each. The rules now are:
 *
 *  - nothing is paid at signup, because an unverified account costs nothing to
 *    make;
 *  - nothing is paid until the invited account verifies (email, or identity);
 *  - an inviting account earns at most REFERRAL_MONTHLY_CAP points from invites
 *    in one calendar month, across every invite it has;
 *  - the whole invite is worth a couple of hundred points at most.
 *
 * Existing accounts keep what they were paid; there is no backfill.
 */

/** Nothing is paid for a signup any more: an unverified account is free to make. */
export const REFERRAL_SIGNUP_POINTS = 0;
/** Paid to the inviter when the invited account verifies. */
export const REFERRAL_VERIFIED_POINTS = 50;
/** Paid to the inviter once a verified invitee becomes genuinely active. */
export const REFERRAL_ACTIVE_POINTS = 50;
/**
 * Paid to the invitee, on verification, on top of the normal signup bonus.
 * The invite page, the /join/<code> landing page, the rewards page and the
 * Telegram command all read this constant, so the copy moves with it.
 */
export const REFERRAL_JOINEE_POINTS = 100;
/**
 * Most points one inviting account can earn from invites in a calendar month.
 * One invite pays the inviter at most REFERRAL_VERIFIED_POINTS +
 * REFERRAL_ACTIVE_POINTS = 100, so the cap is two invites' worth: a farm has to
 * spread across months and across many inviters to make anything, and every
 * invitee has to verify first. The whole invite, both sides together, is 200.
 */
export const REFERRAL_MONTHLY_CAP = 200;

/** Ambiguous characters removed so codes survive being read aloud. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Crypto random, not Math.random. A code that only attributes a signup is still
 * a code someone could try to predict, and the generator that produces it should
 * not be one whose internal state can be recovered from its own output.
 */
function randomCode(len = 7): string {
  let out = '';
  for (let i = 0; i < len; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/**
 * Returns the user's referral code, creating one on first call.
 * Retries on the (very unlikely) collision with an existing code.
 */
export async function ensureReferralCode(userId: string): Promise<string> {
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { referralCode: true } });
  if (current?.referralCode) return current.referralCode;

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomCode();
    try {
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { referralCode: code },
        select: { referralCode: true }
      });
      return updated.referralCode!;
    } catch {
      // Unique violation — try another code.
    }
  }
  throw new Error('Could not allocate a referral code');
}

/** Resolves a shared code (or a username, which people also paste) to a user id. */
export async function resolveReferrer(raw: string): Promise<{ id: string; username: string } | null> {
  const value = raw.trim();
  if (!value) return null;

  const byCode = await prisma.user.findUnique({
    where: { referralCode: value.toUpperCase() },
    select: { id: true, username: true }
  });
  if (byCode) return byCode;

  const byName = await prisma.user.findFirst({
    where: { username: { equals: value.replace(/^@/, ''), mode: 'insensitive' } },
    select: { id: true, username: true }
  });
  return byName ?? null;
}

/**
 * Attributes a brand-new account to its inviter. No points move here: the
 * invite pays nothing until the invited account verifies (see
 * creditReferralOnVerification). Silently no-ops on self-referral or a missing
 * referrer so signup never fails because of a bad invite link.
 */
export async function attachReferral(newUserId: string, code: string | undefined | null) {
  if (!code) return { attached: false as const };
  const referrer = await resolveReferrer(code);
  if (!referrer || referrer.id === newUserId) return { attached: false as const };

  await prisma.user.update({ where: { id: newUserId }, data: { referredById: referrer.id } });

  return { attached: true as const, referrer };
}

/** Points an inviter has already been paid from invites this calendar month. */
export async function referralPaidThisMonth(inviterId: string): Promise<number> {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const sum = await prisma.pointsLedger.aggregate({
    where: { userId: inviterId, reason: 'REFERRAL', createdAt: { gte: monthStart } },
    _sum: { amount: true }
  });
  return sum._sum.amount ?? 0;
}

/**
 * How much of a wanted invite payout the inviter can still be paid this month.
 * Never negative, never more than the amount asked for.
 */
async function referralHeadroom(inviterId: string, wanted: number): Promise<number> {
  if (wanted <= 0) return 0;
  const paid = await referralPaidThisMonth(inviterId);
  return Math.max(0, Math.min(wanted, REFERRAL_MONTHLY_CAP - paid));
}

/**
 * Pays the invite once the invited account proves it is a real account: its own
 * joining gift, and the inviter's verified-invite points (subject to the
 * monthly cap). Called from the email verification confirmation; the
 * idempotency keys make a replayed token free.
 */
export async function creditReferralOnVerification(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, referredById: true }
  });
  if (!user?.referredById) return { credited: false as const };

  // The joining gift is its own ledger reason: the invited account's history
  // must say what the points were for, and the inviter's rows must not be mixed
  // with it. The idempotency key makes a retry or a double submit free.
  await awardPoints({
    userId: user.id,
    amount: REFERRAL_JOINEE_POINTS,
    reason: 'REFERRAL_JOIN',
    refType: 'user',
    refId: user.referredById,
    note: 'مكافأة انضمام عبر رابط دعوة — بعد تأكيد الحساب',
    idempotencyKey: `referral:join:${user.id}`
  });

  const headroom = await referralHeadroom(user.referredById, REFERRAL_VERIFIED_POINTS);
  if (headroom <= 0) return { credited: false as const, capped: true as const, inviterId: user.referredById };

  const result = await awardPoints({
    userId: user.referredById,
    amount: headroom,
    reason: 'REFERRAL',
    refType: 'user',
    refId: user.id,
    note: 'مكافأة دعوة — العضو المدعو أكّد حسابه',
    idempotencyKey: `referral:verified:${user.id}`
  });

  return { credited: !result.duplicate, inviterId: user.referredById, amount: headroom };
}

/**
 * Pays the inviter the "active" bonus the first time a verified invited account
 * proves it is a real person. An unverified invitee pays nothing, and the
 * monthly cap applies on top, so activity can never push an inviter past
 * REFERRAL_MONTHLY_CAP in a month.
 */
export async function creditReferrerForActivity(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, referredById: true, emailVerified: true, verifiedAt: true }
  });
  if (!user?.referredById) return { credited: false as const };
  // An invite pays nothing until the invited account verifies.
  if (!user.emailVerified && !user.verifiedAt) return { credited: false as const, unverified: true as const };

  const headroom = await referralHeadroom(user.referredById, REFERRAL_ACTIVE_POINTS);
  if (headroom <= 0) return { credited: false as const, capped: true as const, inviterId: user.referredById };

  const result = await awardPoints({
    userId: user.referredById,
    amount: headroom,
    reason: 'REFERRAL',
    refType: 'user',
    refId: userId,
    note: 'مكافأة دعوة — العضو المدعو أصبح نشطًا',
    idempotencyKey: `referral:active:${userId}`
  });

  return { credited: !result.duplicate, inviterId: user.referredById, amount: headroom };
}

/** Dashboard payload: the code, the link, and how the invites are performing. */
export async function referralStats(userId: string) {
  const code = await ensureReferralCode(userId);

  const [total, active, earned] = await Promise.all([
    prisma.user.count({ where: { referredById: userId } }),
    prisma.user.count({
      where: {
        referredById: userId,
        OR: [
          { videos: { some: {} } },
          { views: { some: {} } },
          { casinoBets: { some: {} } },
          { gameSessions: { some: {} } }
        ]
      }
    }),
    prisma.pointsLedger.aggregate({
      where: { userId, reason: 'REFERRAL' },
      _sum: { amount: true }
    })
  ]);

  return {
    code,
    total,
    active,
    pointsEarned: earned._sum.amount ?? 0,
    pendingActive: Math.max(0, total - active)
  };
}
