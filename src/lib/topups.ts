import { prisma } from './db';
import { ApiError } from './http';
import { audit } from './audit';
import { notify } from './notify';
import { awardPoints } from './points';
import { getSettings } from './settings';

/**
 * شحن الرصيد — buying points with money.
 *
 * The money never moves inside the app: the member sends it through one of the
 * owner's routes (Vodafone Cash, InstaPay, bank) and the owner confirms by hand
 * that it arrived. So the only writer of points here is the confirmation step,
 * and a member's own word credits nothing. The price is fixed into the request
 * when it is filed, from the rate in settings, so editing the rate never
 * rewrites a request that is already waiting.
 */

/** Points ledger reason for a confirmed top-up. */
export const TOPUP_POINTS_REASON = 'TOPUP_CONFIRMED' as const;

export const TOPUP_METHODS = ['VODAFONE_CASH', 'INSTAPAY', 'BANK'] as const;
export type TopUpMethod = (typeof TOPUP_METHODS)[number];

export const TOPUP_METHOD_LABEL: Record<TopUpMethod, string> = {
  VODAFONE_CASH: 'فودافون كاش',
  INSTAPAY: 'إنستاباي',
  BANK: 'تحويل بنكي'
};

export type TopUpRoute = { method: TopUpMethod; label: string; handle: string };

/**
 * How long a filed request may wait before it ages out, in hours. A member can
 * only have one request waiting at a time, so without this a request that
 * nobody ever decided would block that member from buying points again, for
 * good. Expiring it credits nothing: the money was never confirmed.
 */
export const TOPUP_PENDING_TTL_HOURS = 48;

export function topUpExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + TOPUP_PENDING_TTL_HOURS * 60 * 60 * 1000);
}

export function topUpIsStale(createdAt: Date, now: Date = new Date()): boolean {
  return topUpExpiresAt(createdAt).getTime() <= now.getTime();
}

const TOPUP_EXPIRED_NOTE = `مفيش تأكيد خلال ${TOPUP_PENDING_TTL_HOURS} ساعة`;

/**
 * Ages out waiting requests that nobody decided. Called before anything reads
 * or counts the waiting queue, so a ghost request cannot block a member or sit
 * in the owner's table looking live.
 */
export async function expireStaleTopUps(userId?: string) {
  const res = await prisma.topUpRequest.updateMany({
    where: {
      status: 'PENDING',
      createdAt: { lte: new Date(Date.now() - TOPUP_PENDING_TTL_HOURS * 60 * 60 * 1000) },
      ...(userId ? { userId } : {})
    },
    data: { status: 'EXPIRED', decidedAt: new Date(), reviewNote: TOPUP_EXPIRED_NOTE }
  });
  return res.count;
}

export type TopUpClosedReason = 'DISABLED' | 'NO_ROUTE' | 'NO_RATE';

export type TopUpConfig = {
  /** False until the owner switches it on, a route exists and a rate is set. */
  open: boolean;
  /** Why it is shut, so the member is told the truth instead of a guess. */
  closedReason: TopUpClosedReason | null;
  /** The owner's switch, separate from whether a route happens to exist. */
  enabled: boolean;
  egpPer1000Points: number;
  minPoints: number;
  maxPoints: number;
  routes: TopUpRoute[];
};

/**
 * What the top-up screen may show. A route only appears once the owner has put
 * a real number or handle in settings, and the whole screen stays closed until
 * at least one route exists: there is nothing to instruct a member to do
 * otherwise.
 */
export async function topUpConfig(): Promise<TopUpConfig> {
  const s = await getSettings();
  const all: TopUpRoute[] = [
    { method: 'VODAFONE_CASH', label: TOPUP_METHOD_LABEL.VODAFONE_CASH, handle: (s.vodafoneCashNumber ?? '').trim() },
    { method: 'INSTAPAY', label: TOPUP_METHOD_LABEL.INSTAPAY, handle: (s.instapayHandle ?? '').trim() },
    { method: 'BANK', label: TOPUP_METHOD_LABEL.BANK, handle: (s.bankDetails ?? '').trim() }
  ];
  // A route only exists once the owner has put a real number or handle in.
  const routes = all.filter((r) => r.handle.length > 0);

  const rate = Number(s.topupEgpPer1000Points);
  const egpPer1000Points = Number.isFinite(rate) && rate > 0 ? rate : 0;
  const enabled = s.topupEnabled === true;
  // A number in settings is not consent to publish it for a new purchase: the
  // switch is the owner's word, and it is off until he gives it.
  const closedReason: TopUpClosedReason | null = !enabled
    ? 'DISABLED'
    : routes.length === 0
      ? 'NO_ROUTE'
      : egpPer1000Points > 0
        ? null
        : 'NO_RATE';
  return {
    open: closedReason === null,
    closedReason,
    enabled,
    egpPer1000Points,
    minPoints: Math.max(1, Math.round(Number(s.topupMinPoints) || 1000)),
    maxPoints: Math.max(1, Math.round(Number(s.topupMaxPoints) || 100000)),
    routes
  };
}

/** What the member owes for a number of points, in piastres. Rounded up, never
 *  down, so a fractional rate cannot leave the platform short. */
export function topUpCents(points: number, egpPer1000Points: number): number {
  if (!Number.isInteger(points) || points <= 0) {
    throw new ApiError(422, 'اكتب عدد نقاط صحيح', 'BAD_POINTS');
  }
  if (!Number.isFinite(egpPer1000Points) || egpPer1000Points <= 0) {
    throw new ApiError(409, 'سعر النقاط مش متحدد', 'TOPUP_RATE_UNSET');
  }
  return Math.ceil((points * egpPer1000Points * 100) / 1000);
}

/**
 * Files a top-up request. One request may wait at a time: a second one would
 * only make the same member's queue harder to match against one transfer.
 */
export async function createTopUpRequest(args: {
  userId: string;
  points: number;
  method: string;
  reference?: string | null;
  note?: string | null;
  ip?: string;
}) {
  const config = await topUpConfig();
  if (!config.open) {
    throw new ApiError(409, 'الشحن مش مفتوح دلوقتي', 'TOPUP_CLOSED');
  }
  const points = Math.round(Number(args.points));
  if (!Number.isInteger(points) || points < config.minPoints || points > config.maxPoints) {
    throw new ApiError(
      422,
      `عدد النقاط لازم يكون بين ${config.minPoints.toLocaleString('en-US')} و ${config.maxPoints.toLocaleString('en-US')}`,
      'BAD_POINTS'
    );
  }
  const method = TOPUP_METHODS.includes(args.method as TopUpMethod) ? (args.method as TopUpMethod) : null;
  if (!method || !config.routes.some((r) => r.method === method)) {
    throw new ApiError(422, 'اختار طريقة الدفع الأول', 'BAD_METHOD');
  }
  // Clear out anything that aged out first: a request nobody decided must not
  // block this member from filing a new one.
  await expireStaleTopUps(args.userId);
  const pending = await prisma.topUpRequest.findFirst({ where: { userId: args.userId, status: 'PENDING' } });
  if (pending) {
    throw new ApiError(409, 'عندك طلب شحن مستني التأكيد، استنى لحد ما يتمر أو يتلغي', 'TOPUP_PENDING');
  }
  const amountCents = topUpCents(points, config.egpPer1000Points);
  const req = await prisma.topUpRequest.create({
    data: {
      userId: args.userId,
      points,
      amountCents,
      currency: 'EGP',
      method,
      reference: args.reference?.trim().slice(0, 80) || null,
      note: args.note?.trim().slice(0, 300) || null
    }
  });
  await audit({
    actorId: args.userId,
    action: 'TOPUP_REQUEST',
    targetType: 'top_up_request',
    targetId: req.id,
    metadata: { points, amountCents, method, reference: req.reference },
    ip: args.ip
  });
  const owners = await prisma.user.findMany({
    where: { OR: [{ isRoot: true }, { role: 'ROOT_ADMIN' }], status: 'ACTIVE' },
    select: { id: true },
    take: 20
  });
  await Promise.all(
    owners.map((o) =>
      notify({
        userId: o.id,
        type: 'SYSTEM',
        title: 'طلب شحن رصيد جديد',
        body: `${points.toLocaleString('en-US')} نقطة — ${(amountCents / 100).toLocaleString('en-US')} ج.م عن طريق ${TOPUP_METHOD_LABEL[method]}`.slice(0, 200),
        link: '/admin/topups'
      }).catch(() => null)
    )
  );
  return req;
}

/** The member withdraws their own request before the owner acts on it. */
export async function cancelTopUpRequest(args: { id: string; userId: string; ip?: string }) {
  const claimed = await prisma.topUpRequest.updateMany({
    where: { id: args.id, userId: args.userId, status: 'PENDING' },
    data: { status: 'CANCELED', decidedAt: new Date() }
  });
  if (claimed.count === 0) throw new ApiError(409, 'الطلب مش متاح للإلغاء', 'NOT_CANCELABLE');
  await audit({
    actorId: args.userId,
    action: 'TOPUP_CANCEL',
    targetType: 'top_up_request',
    targetId: args.id,
    metadata: {},
    ip: args.ip
  });
  return { status: 'CANCELED' as const };
}

/**
 * The owner confirms the money arrived (PAID) or refuses the request.
 *
 * Confirming is the only path that credits points, and it credits exactly once:
 * the status flip from PENDING is the lock, and the ledger row carries an
 * idempotency key derived from the request. The flip, the ledger row and the
 * link between them commit together in one transaction, so there is no state
 * where a request reads PAID with nothing behind it.
 */
export async function decideTopUpRequest(args: {
  id: string;
  reviewerId: string;
  approve: boolean;
  reviewNote?: string | null;
  ip?: string;
}) {
  const req = await prisma.topUpRequest.findUnique({ where: { id: args.id } });
  if (!req) throw new ApiError(404, 'الطلب مش موجود', 'NOT_FOUND');
  if (req.status === 'EXPIRED' || (req.status === 'PENDING' && topUpIsStale(req.createdAt))) {
    // An aged-out request credits nothing. The member files a fresh one at the
    // rate in force now, and the money is matched against that.
    await prisma.topUpRequest.updateMany({
      where: { id: req.id, status: 'PENDING' },
      data: { status: 'EXPIRED', decidedAt: new Date(), reviewNote: TOPUP_EXPIRED_NOTE }
    });
    throw new ApiError(409, 'الطلب ده فات وقته، العضو يبعت طلب جديد', 'TOPUP_EXPIRED');
  }
  if (req.status !== 'PENDING') throw new ApiError(409, 'الطلب ده اتحسم خلاص', 'ALREADY_DECIDED');

  // The flip, the ledger row and the link between them commit together or not
  // at all. If the credit throws, the whole transaction rolls back and the
  // request is still PENDING, so there is nothing to undo by hand.
  const ledgerId = await prisma.$transaction(async (tx) => {
    const claimed = await tx.topUpRequest.updateMany({
      where: { id: req.id, status: 'PENDING' },
      data: {
        status: args.approve ? 'PAID' : 'REJECTED',
        reviewerId: args.reviewerId,
        reviewNote: args.reviewNote?.trim().slice(0, 300) || null,
        decidedAt: new Date()
      }
    });
    if (claimed.count === 0) throw new ApiError(409, 'الطلب ده اتحسم خلاص', 'ALREADY_DECIDED');
    if (!args.approve) return null;
    const res = await awardPoints(
      {
        userId: req.userId,
        amount: req.points,
        reason: TOPUP_POINTS_REASON,
        refType: 'top_up_request',
        refId: req.id,
        note: `شحن ${req.points.toLocaleString('en-US')} نقطة مقابل ${(req.amountCents / 100).toLocaleString('en-US')} ج.م`,
        idempotencyKey: `topup:${req.id}`
      },
      tx
    );
    await tx.topUpRequest.update({ where: { id: req.id }, data: { ledgerId: res.entry.id } });
    return res.entry.id;
  });

  await audit({
    actorId: args.reviewerId,
    action: args.approve ? 'TOPUP_CONFIRM' : 'TOPUP_REJECT',
    targetType: 'top_up_request',
    targetId: req.id,
    metadata: { userId: req.userId, points: req.points, amountCents: req.amountCents, reviewNote: args.reviewNote ?? null },
    ip: args.ip
  });
  await notify({
    userId: req.userId,
    type: 'SYSTEM',
    title: args.approve ? 'تم شحن رصيدك ✅' : 'طلب الشحن ما تمّش',
    body: args.approve
      ? `${req.points.toLocaleString('en-US')} نقطة وصلوا لرصيدك.`
      : `طلب ${req.points.toLocaleString('en-US')} نقطة اترفض. ${args.reviewNote?.trim() || ''}`.slice(0, 200),
    link: '/wallet'
  }).catch(() => null);

  return { status: args.approve ? ('PAID' as const) : ('REJECTED' as const), ledgerId };
}
