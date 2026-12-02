import { prisma } from './db';
import { ApiError } from './http';
import { audit } from './audit';
import { notify } from './notify';
import { awardPoints } from './points';
import { applyEntry, ensureAccounts } from './wallet';

/**
 * Balance requests: non-root staff can never change a balance directly. They file a
 * request; only ROOT_ADMIN approves, and only then is the change applied (once).
 */
export type BalanceKind = 'POINTS' | 'CASH' | 'REWARD';

/** Per-request caps for requests filed by non-root staff. */
export const REQUEST_CAPS: Record<BalanceKind, { min: number; max: number }> = {
  POINTS: { min: 1, max: 10_000 },
  CASH: { min: 100, max: 100_000 }, // 1 to 1,000 EGP, in cents
  REWARD: { min: -100_000, max: 100_000 }
};

export function validateRequestAmount(kind: BalanceKind, amount: number): void {
  const cap = REQUEST_CAPS[kind];
  if (!Number.isInteger(amount) || amount === 0 || amount < cap.min || amount > cap.max) {
    throw new ApiError(422, 'المبلغ خارج الحد المسموح لطلبات الرصيد', 'BAD_AMOUNT');
  }
}

export async function createBalanceRequest(args: {
  requesterId: string;
  targetUserId: string;
  kind: BalanceKind;
  amount: number;
  note: string;
  ip?: string;
}) {
  validateRequestAmount(args.kind, args.amount);
  const note = args.note.trim();
  if (note.length < 3) throw new ApiError(422, 'اكتب سبب الطلب', 'NOTE_REQUIRED');
  const target = await prisma.user.findUnique({ where: { id: args.targetUserId }, select: { id: true } });
  if (!target) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');
  const req = await prisma.balanceRequest.create({
    data: { requesterId: args.requesterId, targetUserId: args.targetUserId, kind: args.kind, amount: args.amount, note: note.slice(0, 300) }
  });
  await audit({
    actorId: args.requesterId,
    action: 'BALANCE_REQUEST',
    targetType: 'balance_request',
    targetId: req.id,
    metadata: { targetUserId: args.targetUserId, kind: args.kind, amount: args.amount, note: req.note },
    ip: args.ip
  });
  const roots = await prisma.user.findMany({ where: { OR: [{ isRoot: true }, { role: 'ROOT_ADMIN' }], status: 'ACTIVE' }, select: { id: true }, take: 20 });
  await Promise.all(
    roots.map((r) =>
      notify({ userId: r.id, type: 'SYSTEM', title: 'طلب إضافة رصيد ينتظر موافقتك', body: `${args.kind} ${args.amount} — ${req.note}`.slice(0, 200), link: '/admin/balance-requests' }).catch(() => null)
    )
  );
  return req;
}

async function applyRequest(r: { id: string; targetUserId: string; kind: string; amount: number; note: string }) {
  if (r.kind === 'POINTS') {
    await awardPoints({ userId: r.targetUserId, amount: r.amount, reason: 'ADMIN_ADJUSTMENT', note: r.note, idempotencyKey: `balreq:${r.id}` });
    await notify({ userId: r.targetUserId, type: 'SYSTEM', title: 'تمت إضافة نقاط لرصيدك 🎁', body: `${r.amount.toLocaleString('en-US')} نقطة. ${r.note}`.slice(0, 200), link: '/wallet' }).catch(() => null);
  } else if (r.kind === 'CASH') {
    await prisma.earningsLedger.upsert({
      where: { idempotencyKey: `balreq:${r.id}` },
      create: { userId: r.targetUserId, amountCents: r.amount, currency: 'EGP', reason: 'ADJUSTMENT', status: 'PAYABLE', refType: 'admin_credit', note: r.note, idempotencyKey: `balreq:${r.id}` },
      update: {}
    });
    await notify({ userId: r.targetUserId, type: 'EARNINGS', title: 'تمت إضافة رصيد لأرباحك 💰', body: r.note.slice(0, 200), link: '/wallet' }).catch(() => null);
  } else if (r.kind === 'REWARD') {
    await ensureAccounts(r.targetUserId);
    await applyEntry({ userId: r.targetUserId, kind: 'REWARD', delta: r.amount, reason: 'ADMIN_ADJUSTMENT', refType: 'admin_credit', refId: r.id, note: r.note, idempotencyKey: `balreq:${r.id}` });
  } else {
    throw new ApiError(422, 'نوع غير معروف', 'BAD_KIND');
  }
}

/** ROOT_ADMIN only (caller checks isRootActor). Approve applies exactly once. */
export async function decideBalanceRequest(args: { id: string; reviewerId: string; approve: boolean; reviewNote?: string; ip?: string }) {
  const r = await prisma.balanceRequest.findUnique({ where: { id: args.id } });
  if (!r) throw new ApiError(404, 'الطلب غير موجود', 'NOT_FOUND');
  if (r.requesterId === args.reviewerId) throw new ApiError(403, 'لا يمكنك اعتماد طلبك بنفسك', 'SELF_APPROVAL');
  const next = args.approve ? 'APPROVED' : 'REJECTED';
  // The status flip is the lock: only one decision can win.
  const claimed = await prisma.balanceRequest.updateMany({
    where: { id: r.id, status: 'PENDING' },
    data: { status: next, reviewerId: args.reviewerId, reviewNote: args.reviewNote?.slice(0, 300) ?? null, decidedAt: new Date() }
  });
  if (claimed.count === 0) throw new ApiError(409, 'تم البت في هذا الطلب بالفعل', 'ALREADY_DECIDED');
  if (args.approve) {
    try {
      await applyRequest(r);
      await prisma.balanceRequest.update({ where: { id: r.id }, data: { appliedAt: new Date() } });
    } catch (e) {
      await prisma.balanceRequest.updateMany({ where: { id: r.id }, data: { status: 'PENDING', reviewerId: null, decidedAt: null } });
      throw e;
    }
  }
  await audit({
    actorId: args.reviewerId,
    action: args.approve ? 'BALANCE_APPROVE' : 'BALANCE_REJECT',
    targetType: 'balance_request',
    targetId: r.id,
    metadata: { requesterId: r.requesterId, targetUserId: r.targetUserId, kind: r.kind, amount: r.amount, note: r.note, reviewNote: args.reviewNote ?? null },
    ip: args.ip
  });
  await notify({ userId: r.requesterId, type: 'SYSTEM', title: args.approve ? 'تم اعتماد طلب الرصيد' : 'تم رفض طلب الرصيد', body: `${r.kind} ${r.amount}`, link: '/admin/balance-requests' }).catch(() => null);
  return { status: next };
}
