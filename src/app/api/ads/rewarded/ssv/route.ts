import { prisma } from '@/lib/db';
import { awardPoints, earnedToday, isPrismaUniqueError } from '@/lib/points';
import { parseSsvPayload, verifySsvSignature } from '@/lib/admob-ssv';
import { userIdFromCustomData, rewardedPays, REWARDED_POINTS, REWARDED_DAILY_CAP } from '@/lib/admob';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ads/rewarded/ssv
 *
 * AdMob server-side verification callback. Configure this exact URL as the
 * "Server-side verification URL" of the rewarded ad unit in the AdMob console.
 *
 * Nothing is credited unless Google's RSA signature over the callback payload
 * verifies, and every `transaction_id` can only ever be claimed once.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawQuery = url.search.replace(/^\?/, '');
  const payload = parseSsvPayload(url.searchParams);

  const verified = await verifySsvSignature(rawQuery, payload);
  if (!verified) {
    console.warn('[admob-ssv] signature rejected', { tx: payload.transactionId });
    return new Response('INVALID_SIGNATURE', { status: 403 });
  }

  // The switch is off, so nothing is credited even if a callback arrives with a
  // valid signature: no point is paid for an impression we cannot account for.
  if (!rewardedPays()) {
    console.warn('[admob-ssv] rewarded surface is off, nothing credited', { tx: payload.transactionId });
    return new Response('DISABLED', { status: 200 });
  }

  const userId = userIdFromCustomData(payload.customData);
  if (!userId) {
    console.warn('[admob-ssv] missing/invalid custom_data', { tx: payload.transactionId });
    return new Response('INVALID_CUSTOM_DATA', { status: 400 });
  }

  const transactionId = payload.transactionId || `${userId}:${payload.timestamp || Date.now()}`;

  // Idempotency: Google may retry a callback. The unique index makes the second
  // insert fail, and we answer 200 so it stops retrying.
  let claimId: string | null = null;
  try {
    const claim = await prisma.adRewardClaim.create({
      data: {
        userId,
        transactionId,
        adUnit: payload.adUnit,
        adNetwork: payload.adNetwork,
        rewardAmount: payload.rewardAmount,
        rewardItem: payload.rewardItem,
        platform: 'android'
      },
      select: { id: true }
    });
    claimId = claim.id;
  } catch (e) {
    if (isPrismaUniqueError(e)) return new Response('DUPLICATE', { status: 200 });
    console.error('[admob-ssv] claim insert failed', e);
    return new Response('ERROR', { status: 500 });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) {
      await prisma.adRewardClaim.delete({ where: { id: claimId } }).catch(() => null);
      return new Response('UNKNOWN_USER', { status: 200 });
    }

    const earned = await earnedToday(userId, ['AD_REWARDED']).catch(() => 0);
    if (earned + REWARDED_POINTS > REWARDED_DAILY_CAP) {
      await prisma.adRewardClaim.delete({ where: { id: claimId } }).catch(() => null);
      return new Response('DAILY_CAP', { status: 200 });
    }

    const res = await awardPoints({
      userId,
      amount: REWARDED_POINTS,
      reason: 'AD_REWARDED',
      refType: 'admob',
      refId: transactionId,
      note: `Rewarded ad ${payload.adUnit ?? ''}`.trim(),
      idempotencyKey: `admob:${transactionId}`
    });

    await prisma.adRewardClaim.update({
      where: { id: claimId },
      data: { pointsAwarded: res.duplicate ? 0 : res.amount }
    });

    return new Response('OK', { status: 200 });
  } catch (e) {
    console.error('[admob-ssv] award failed', e);
    await prisma.adRewardClaim.delete({ where: { id: claimId } }).catch(() => null);
    return new Response('ERROR', { status: 500 });
  }
}
