import { randomInt } from 'node:crypto';
import { prisma } from './db';
import { awardPoints } from './points';

/**
 * Referral engine.
 *
 * Growth has to come from people bringing people, not from rows in a table.
 * Every account gets a short code the moment it needs one; anyone who signs up
 * through that code is permanently attributed to the inviter, and both sides are
 * paid in points once — the inviter on signup, and again when the invitee
 * actually does something (watches, publishes, plays) so empty signups earn
 * nothing.
 */

/** Points paid when an invited account signs up. */
export const REFERRAL_SIGNUP_POINTS = 150;
/** Points paid to the inviter once the invitee becomes genuinely active. */
export const REFERRAL_ACTIVE_POINTS = 250;
/**
 * Points paid to the invitee on top of the normal signup bonus.
 * Kareem raised this from 100 to 1,000 on 2026-12-08. The invite page, the
 * /join/<code> landing page, the rewards page and the Telegram command all read
 * this constant, so the copy moves with it. Existing accounts keep what they
 * were paid; there is no backfill.
 */
export const REFERRAL_JOINEE_POINTS = 1000;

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
 * Attributes a brand-new account to its inviter and pays both sides.
 * Silently no-ops on self-referral or a missing referrer so signup never fails
 * because of a bad invite link.
 */
export async function attachReferral(newUserId: string, code: string | undefined | null) {
  if (!code) return { attached: false as const };
  const referrer = await resolveReferrer(code);
  if (!referrer || referrer.id === newUserId) return { attached: false as const };

  await prisma.user.update({ where: { id: newUserId }, data: { referredById: referrer.id } });

  await awardPoints({
    userId: referrer.id,
    amount: REFERRAL_SIGNUP_POINTS,
    reason: 'REFERRAL',
    refType: 'user',
    refId: newUserId,
    note: 'مكافأة دعوة — تسجيل عضو جديد',
    idempotencyKey: `referral:signup:${newUserId}`
  });

  // The joining gift is its own ledger reason: the invited account's history
  // must say what the 100 points were for, and the inviter's rows must not be
  // mixed with it. The idempotency key makes a retry or a double submit free.
  await awardPoints({
    userId: newUserId,
    amount: REFERRAL_JOINEE_POINTS,
    reason: 'REFERRAL_JOIN',
    refType: 'user',
    refId: referrer.id,
    note: 'مكافأة انضمام عبر رابط دعوة',
    idempotencyKey: `referral:join:${newUserId}`
  });

  return { attached: true as const, referrer };
}

/**
 * Pays the inviter the "active" bonus the first time an invited account proves
 * it is a real person. Called from the watch/publish/play paths; the idempotency
 * key makes repeated calls free.
 */
export async function creditReferrerForActivity(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, referredById: true }
  });
  if (!user?.referredById) return { credited: false as const };

  const result = await awardPoints({
    userId: user.referredById,
    amount: REFERRAL_ACTIVE_POINTS,
    reason: 'REFERRAL',
    refType: 'user',
    refId: userId,
    note: 'مكافأة دعوة — العضو المدعو أصبح نشطًا',
    idempotencyKey: `referral:active:${userId}`
  });

  return { credited: !result.duplicate, inviterId: user.referredById };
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
