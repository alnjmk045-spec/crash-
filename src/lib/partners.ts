import { Prisma, type CommissionStatus, type PartnerLevel, type PartnerStatus, type PointsReason } from '@prisma/client';
import { prisma } from './db';
import { ApiError } from './http';
import { awardPoints } from './points';
import { ensureReferralCode } from './referral';
import { effectiveTerms } from './partner/rates';
import { monthStart, termsAt } from './partner/terms-schedule';
import { AGREEMENT_VERSION } from './partner/foundation';
import { notifyPartner } from './partner/webhooks';

/**
 * Partner and agent program.
 *
 * A partner is a member with a shareable link. Everyone who signs up through
 * that link is attributed to them by the existing referral engine, and the
 * partner earns a share of what those members earn, up to three levels deep.
 *
 * Everything here writes only to `Partner`, `PartnerClick`, `CommissionEntry`
 * and the points ledger. No wallet row, deposit, withdrawal, payout or
 * ClubAgent balance is read or written by this module.
 */

/** Share of a referred member's earnings, by depth: 10% / 3% / 1%. */
export const COMMISSION_RATES_BPS = [1000, 300, 100] as const;

/** Levels deep commissions are paid. */
export const MAX_COMMISSION_LEVELS = COMMISSION_RATES_BPS.length;

/** Minimum single commission worth writing, in points. */
export const MIN_COMMISSION_POINTS = 1;

/**
 * Hard ceiling on what one partner can accrue in a calendar month, in points.
 * Commission is paid in withdrawable points, so an uncapped multi-level rate is
 * an open-ended liability. The cap is enforced at accrual time and can be
 * changed at runtime through the `commissions.monthlyCapPoints` setting.
 */
export const DEFAULT_MONTHLY_CAP_POINTS = 50_000;

/** Setting key that overrides the monthly cap. */
export const MONTHLY_CAP_SETTING = 'commissions.monthlyCapPoints';

/** Setting key that overrides the rates, as comma-separated basis points. */
export const RATES_SETTING = 'commissions.ratesBps';

/** Parses a "1000,300,100" style setting into rates, falling back on nonsense. */
export function parseRates(raw: string | null | undefined): number[] {
  if (!raw) return [...COMMISSION_RATES_BPS];
  const parts = raw
    .split(',')
    .map((p) => Number(p.trim()))
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 5000);
  return parts.length ? parts.slice(0, MAX_COMMISSION_LEVELS) : [...COMMISSION_RATES_BPS];
}

/**
 * What a partner may still be paid this month. Returns 0 when the cap is spent,
 * so the caller writes nothing rather than a cosmetic row.
 */
export function remainingMonthlyAllowance(accruedThisMonth: number, cap: number): number {
  if (!Number.isFinite(cap) || cap <= 0) return 0;
  return Math.max(0, Math.floor(cap) - Math.max(0, Math.floor(accruedThisMonth)));
}

/** Caps one commission row against what is left of the month's allowance. */
export function capCommission(amountPoints: number, allowance: number): number {
  if (amountPoints <= 0 || allowance <= 0) return 0;
  return Math.min(Math.floor(amountPoints), Math.floor(allowance));
}

/**
 * Points reasons that count as member earnings for commission purposes.
 * Bonuses, adjustments, redemptions, casino play and commissions themselves are
 * excluded so nobody earns a commission on free money or on another commission.
 */
export const COMMISSIONABLE_REASONS: PointsReason[] = [
  'TASK_REWARD',
  'VIDEO_WATCHED',
  'VIDEO_PUBLISHED',
  'VIDEO_LIKE_RECEIVED',
  'COMMENT_RECEIVED',
  'GAME_COMPLETED',
  'GAME_ACHIEVEMENT',
  'DAILY_CHALLENGE',
  'DAILY_LOGIN',
  'AD_REWARDED',
  'POLL_REWARD'
];

export const LEVEL_LABELS: Record<PartnerLevel, string> = {
  DIRECTOR: 'مدير شبكة',
  MANAGER: 'مدير',
  AGENT: 'وكيل',
  MASTER_AGENT: 'ماستر إيجنت',
  SENIOR_AGENT: 'سينيور إيجنت',
  SUB_AGENT: 'وكيل فرعي',
  PARTNER_MANAGER: 'مدير شركاء'
};

export const STATUS_LABELS: Record<PartnerStatus, string> = {
  APPLIED: 'طلب جديد',
  ACTIVE: 'نشط',
  SUSPENDED: 'موقوف',
  REJECTED: 'مرفوض',
  WITHDRAWN: 'منسحب'
};

export const COMMISSION_STATUS_LABELS: Record<CommissionStatus, string> = {
  PENDING: 'مستحق',
  APPROVED: 'معتمد ومدفوع',
  REVERSED: 'ملغي'
};

/** Rate in basis points for a 1-based depth. 0 when deeper than the program. */
export function rateForLevel(level: number): number {
  if (!Number.isInteger(level) || level < 1) return 0;
  return COMMISSION_RATES_BPS[level - 1] ?? 0;
}

/** Whole points a partner earns on a basis amount. Floors, never rounds up. */
export function commissionPoints(basisPoints: number, rateBps: number): number {
  if (basisPoints <= 0 || rateBps <= 0) return 0;
  return Math.floor((basisPoints * rateBps) / 10_000);
}

/** One ledger event can pay one partner at one depth exactly once. */
export function commissionKey(ledgerId: string, partnerId: string): string {
  return `cm:${ledgerId}:${partnerId}`;
}

/** How many levels below them a partner may create, by their own level. */
export function subPartnerDepth(level: PartnerLevel): number {
  if (level === 'DIRECTOR' || level === 'MASTER_AGENT') return 2;
  if (level === 'MANAGER' || level === 'SENIOR_AGENT') return 1;
  if (level === 'PARTNER_MANAGER') return 2;
  return 0;
}

export type PartnerRow = {
  id: string;
  userId: string;
  code: string;
  level: PartnerLevel;
  parentId: string | null;
  status: PartnerStatus;
  approvedAt: Date | null;
  createdAt: Date;
  username?: string;
};

export async function partnerForUser(userId: string) {
  return prisma.partner.findUnique({ where: { userId } });
}

/**
 * Applies to the program. The partner code is the member's own referral code,
 * so a partner link and an invite link are the same link and the existing
 * referral engine does the attribution.
 */
export async function applyAsPartner(userId: string, input: { note?: string; parentCode?: string }) {
  const existing = await prisma.partner.findUnique({ where: { userId } });
  if (existing) return existing;

  const code = await ensureReferralCode(userId);

  let parentId: string | null = null;
  if (input.parentCode) {
    const parent = await prisma.partner.findUnique({
      where: { code: input.parentCode.trim().toUpperCase() },
      select: { id: true, userId: true, status: true }
    });
    if (parent && parent.userId !== userId) parentId = parent.id;
  }

  return prisma.partner.create({
    data: { userId, code, parentId, note: input.note?.slice(0, 300) ?? null }
  });
}

export async function approvePartner(partnerId: string, level: PartnerLevel) {
  const partner = await prisma.partner.findUnique({ where: { id: partnerId } });
  if (!partner) throw new ApiError(404, 'الشريك مش موجود.', 'PARTNER_NOT_FOUND');
  // A partner created beneath another partner never filled in the apply form,
  // so their signature on the agreement has to exist before the desk can
  // approve them. Self-applied partners accepted at application time.
  if (partner.parentId) {
    const accepted = await prisma.partnerAgreement.findFirst({
      where: { partnerId: partner.id, version: AGREEMENT_VERSION },
      select: { id: true }
    });
    if (!accepted) throw new ApiError(409, 'الشريك ده لسه مقبلش الاتفاقية.', 'AGREEMENT_REQUIRED');
  }
  const updated = await prisma.partner.update({
    where: { id: partnerId },
    data: { status: 'ACTIVE', level, approvedAt: new Date() },
    select: { id: true, code: true, parentId: true, level: true, status: true }
  });
  notifyPartner(updated.id, 'partner.approved', { code: updated.code, level: updated.level });
  if (updated.parentId) notifyPartner(updated.parentId, 'agent.joined', { code: updated.code, level: updated.level });
  return updated;
}

/**
 * Suspends a partner. There is deliberately no way to set ACTIVE from here:
 * going live must pass the agreement check, and the only door to it is
 * activatePartner in partner/agents.ts. Keeping a generic status setter is how
 * the desk ended up with two doors to the same state.
 */
export async function suspendPartner(partnerId: string) {
  return prisma.partner.update({ where: { id: partnerId }, data: { status: 'SUSPENDED' } });
}

/**
 * Statuses whose pending commission may still be paid. A partner who stopped
 * participating still gets what they earned before they stopped; only a desk
 * suspension or a partner who never went live is held back.
 */
export function commissionPayable(status: PartnerStatus): boolean {
  return status === 'ACTIVE' || status === 'WITHDRAWN';
}

/**
 * The partner stopping their own participation (agreement clause 9).
 *
 * It takes effect immediately for new accrual: a partner who is not ACTIVE
 * earns nothing new and passes nothing up the chain, because the accrual only
 * walks through ACTIVE partners. Nothing is deleted. The partner row, the
 * accepted agreement, every commission row and the downline stay readable, and
 * pending commission still settles under the normal approval rules.
 */
export async function stopParticipation(input: { userId: string }) {
  const partner = await prisma.partner.findUnique({
    where: { userId: input.userId },
    select: { id: true, status: true }
  });
  if (!partner) throw new ApiError(404, 'مفيش حساب شراكة على العضو ده.', 'NOT_A_PARTNER');
  if (partner.status === 'WITHDRAWN') {
    return prisma.partner.findUniqueOrThrow({ where: { id: partner.id } });
  }
  if (partner.status !== 'ACTIVE') {
    throw new ApiError(409, 'الحساب مش نشط، فمفيش مشاركة تتوقف.', 'PARTNER_NOT_ACTIVE');
  }

  const row = await prisma.partner.update({
    where: { id: partner.id },
    data: { status: 'WITHDRAWN', withdrawnAt: new Date() }
  });
  // The upline must not keep counting on a line that left.
  if (row.parentId) notifyPartner(row.parentId, 'agent.left', { code: row.code, level: row.level });
  return row;
}

/** Walks up the tree from a partner, nearest first, at most `levels` rows. */
export async function partnerChain(partnerId: string, levels = MAX_COMMISSION_LEVELS) {
  const chain: { id: string; userId: string; status: PartnerStatus }[] = [];
  let currentId: string | null = partnerId;
  for (let i = 0; i < levels && currentId; i++) {
    const row: { id: string; userId: string; status: PartnerStatus; parentId: string | null } | null =
      await prisma.partner.findUnique({
        where: { id: currentId },
        select: { id: true, userId: true, status: true, parentId: true }
      });
    if (!row) break;
    chain.push({ id: row.id, userId: row.userId, status: row.status });
    currentId = row.parentId;
  }
  return chain;
}

export function hashPart(value: string | null | undefined): string | null {
  if (!value) return null;
  // Cheap, non-reversible tag for dedupe. Not used for anything security-critical.
  let h = 0;
  const salt = process.env.AUTH_SECRET || 'fortress';
  const s = `${salt}:${value}`;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}

/** Records one landing on a partner link. */
export async function recordClick(code: string, meta: { path?: string | null; ip?: string | null; ua?: string | null }) {
  const partner = await prisma.partner.findUnique({ where: { code: code.trim().toUpperCase() }, select: { id: true, status: true } });
  if (!partner || partner.status !== 'ACTIVE') return null;
  return prisma.partnerClick.create({
    data: {
      partnerId: partner.id,
      code: code.trim().toUpperCase(),
      path: meta.path?.slice(0, 200) ?? null,
      ipHash: hashPart(meta.ip),
      uaHash: hashPart(meta.ua)
    }
  });
}

/** Marks the visit that turned into this signup, so clicks and signups line up. */
export async function attributeSignup(userId: string, code: string) {
  const normalized = code.trim().toUpperCase();
  const partner = await prisma.partner.findUnique({ where: { code: normalized }, select: { id: true, userId: true } });
  if (!partner || partner.userId === userId) return { attributed: false as const };

  const open = await prisma.partnerClick.findFirst({
    where: { partnerId: partner.id, convertedUserId: null },
    orderBy: { createdAt: 'desc' }
  });
  if (open) {
    await prisma.partnerClick.update({ where: { id: open.id }, data: { convertedUserId: userId } });
    return { attributed: true as const, clickId: open.id };
  }
  const created = await prisma.partnerClick.create({
    data: { partnerId: partner.id, code: normalized, convertedUserId: userId, path: 'code-only' }
  });
  return { attributed: true as const, clickId: created.id };
}

export type AccrualResult = {
  scanned: number;
  written: number;
  skipped: number;
  /** Rows written already reversed because the member is voided for fraud. */
  voided?: number;
  /** Rows written but held from approval while the fraud lab's signal is open. */
  held?: number;
};

/**
 * Scans recent member earnings and writes one commission row per partner per
 * level. Idempotent: `dedupeKey` is unique, so re-running never double-pays.
 */
export async function accrueCommissions(input: { hours?: number; limit?: number } = {}): Promise<AccrualResult> {
  const hours = Math.min(Math.max(input.hours ?? 72, 1), 24 * 30);
  const limit = Math.min(Math.max(input.limit ?? 2000, 1), 5000);
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  const [ratesRow, capRow] = await Promise.all([
    prisma.setting.findUnique({ where: { key: RATES_SETTING } }).catch(() => null),
    prisma.setting.findUnique({ where: { key: MONTHLY_CAP_SETTING } }).catch(() => null)
  ]);
  const rates = parseRates(typeof ratesRow?.value === 'string' ? ratesRow.value : null);
  const capPoints = Number(capRow?.value ?? NaN);
  const monthlyCap = Number.isFinite(capPoints) && capPoints > 0 ? capPoints : DEFAULT_MONTHLY_CAP_POINTS;

  // Per-partner terms, if any partner in the network carries their own rule.
  const rules = await prisma.partnerCommissionRule
    .findMany({ select: { partnerId: true, ratesBps: true, monthlyCapPoints: true } })
    .catch(() => []);
  const ruleByPartner = new Map(rules.map((rule) => [rule.partnerId, rule]));

  // Dated terms. A change written today is stamped with the first of next
  // month, so accrual has to ask which version was in force at each earning
  // instead of reading the newest one.
  const versions = await prisma.partnerTermsVersion
    .findMany({
      select: { partnerId: true, ratesBps: true, monthlyCapPoints: true, effectiveFrom: true },
      orderBy: { effectiveFrom: 'asc' }
    })
    .catch(() => [] as { partnerId: string | null; ratesBps: number[]; monthlyCapPoints: number | null; effectiveFrom: Date }[]);
  const programVersions = versions.filter((v) => !v.partnerId);
  const versionsByPartner = new Map<string, { ratesBps: number[]; monthlyCapPoints: number | null; effectiveFrom: Date }[]>();
  for (const v of versions) {
    if (!v.partnerId) continue;
    const list = versionsByPartner.get(v.partnerId) ?? [];
    list.push(v);
    versionsByPartner.set(v.partnerId, list);
  }

  // Deterministic fraud: members already voided never produce a payable row.
  const voids = await prisma.commissionVoid
    .findMany({ select: { sourceUserId: true, reason: true } })
    .catch(() => [] as { sourceUserId: string; reason: string }[]);
  const voidReason = new Map(voids.map((v) => [v.sourceUserId, v.reason]));

  // Suspicion from the fraud lab holds a row instead of paying it. Nothing is
  // voided on a guess; the desk sees the reason and decides.
  const signals = await prisma.fraudSignal
    .findMany({
      where: { status: 'OPEN', kind: { in: ['referral_burst', 'shared_ip'] } },
      select: { kind: true, subjectId: true }
    })
    .catch(() => [] as { kind: string; subjectId: string }[]);
  const burstUserIds = new Set(signals.filter((s) => s.kind === 'referral_burst').map((s) => s.subjectId));
  const sharedIps = new Set(signals.filter((s) => s.kind === 'shared_ip').map((s) => s.subjectId));

  // The cap is a monthly cap, so it resets on the platform's clock (Africa/Cairo)
  // at the same instant the dated terms turn over. One month, one boundary.
  const capWindowStart = monthStart(new Date());
  const monthRows = await prisma.commissionEntry.groupBy({
    by: ['partnerId'],
    where: { createdAt: { gte: capWindowStart }, status: { in: ['PENDING', 'APPROVED'] } },
    _sum: { amountPoints: true }
  });
  const accruedThisMonth = new Map(monthRows.map((r) => [r.partnerId, r._sum.amountPoints ?? 0]));

  const earnings = await prisma.pointsLedger.findMany({
    where: {
      createdAt: { gte: since },
      amount: { gt: 0 },
      reason: { in: COMMISSIONABLE_REASONS }
    },
    orderBy: { createdAt: 'asc' },
    take: limit,
    select: { id: true, userId: true, amount: true, reason: true, createdAt: true }
  });

  const referredIds = Array.from(new Set(earnings.map((e) => e.userId)));
  const users = await prisma.user.findMany({
    where: { id: { in: referredIds }, referredById: { not: null } },
    select: { id: true, referredById: true }
  });
  const referrerByUser = new Map(users.map((u) => [u.id, u.referredById!]));

  const referrerIds = Array.from(new Set(users.map((u) => u.referredById!)));
  const directPartners = await prisma.partner.findMany({
    where: { userId: { in: referrerIds }, status: 'ACTIVE' },
    select: { id: true, userId: true, parentId: true }
  });
  const partnerByUser = new Map(directPartners.map((p) => [p.userId, p]));

  const rows: Prisma.CommissionEntryCreateManyInput[] = [];
  let skipped = 0;
  let voidedCount = 0;
  let heldCount = 0;

  for (const earning of earnings) {
    const referrerId = referrerByUser.get(earning.userId);
    if (!referrerId) continue;
    const direct = partnerByUser.get(referrerId);
    if (!direct) {
      skipped++;
      continue;
    }

    let currentId: string | null = direct.id;
    for (let level = 1; level <= MAX_COMMISSION_LEVELS && currentId; level++) {
      const partnerId: string = currentId;
      // A partner's own dated version wins over the program's, level by level.
      const rule = ruleByPartner.get(partnerId) ?? null;
      const ownVersions =
        versionsByPartner.get(partnerId) ??
        (rule ? [{ ratesBps: rule.ratesBps, monthlyCapPoints: rule.monthlyCapPoints, effectiveFrom: new Date(0) }] : []);
      const terms = termsAt({
        at: earning.createdAt,
        partnerVersions: ownVersions,
        programVersions,
        fallback: { rates, monthlyCap }
      });
      const rateBps = terms.rates[level - 1] ?? 0;
      const allowance = remainingMonthlyAllowance(accruedThisMonth.get(partnerId) ?? 0, terms.monthlyCap);
      const amountPoints = capCommission(commissionPoints(earning.amount, rateBps), allowance);
      if (amountPoints >= MIN_COMMISSION_POINTS) {
        const voided = voidReason.get(earning.userId);
        const base = {
          partnerId,
          sourceUserId: earning.userId,
          level,
          basisPoints: earning.amount,
          rateBps,
          amountPoints,
          dedupeKey: commissionKey(earning.id, partnerId),
          refType: 'points_ledger',
          refId: earning.id
        };
        if (voided) {
          // Visible on the ledger, never payable, and it does not eat the cap.
          rows.push({ ...base, status: 'REVERSED', note: `${earning.reason} · ${level} · void: ${voided}` });
          voidedCount++;
        } else {
          accruedThisMonth.set(partnerId, (accruedThisMonth.get(partnerId) ?? 0) + amountPoints);
          rows.push({ ...base, note: `${earning.reason} · ${level}` });
        }
      }
      const next: { parentId: string | null; status: PartnerStatus } | null = await prisma.partner.findUnique({
        where: { id: partnerId },
        select: { parentId: true, status: true }
      });
      currentId = next?.parentId ?? null;
      if (next && next.status !== 'ACTIVE' && currentId) {
        // A suspended partner breaks the chain above them.
        currentId = null;
      }
    }
  }

  if (rows.length === 0) return { scanned: earnings.length, written: 0, skipped, voided: 0, held: 0 };

  // The returned totals say how many rows this run actually wrote, because the
  // desk shows them as such. A re-scan sees the same earnings again and would
  // otherwise count rows that were already there, so the existing keys are
  // dropped before counting and before writing.
  const keys = rows.map((r) => r.dedupeKey).filter((k): k is string => typeof k === 'string');
  const existing =
    keys.length > 0
      ? await prisma.commissionEntry
          .findMany({ where: { dedupeKey: { in: keys } }, select: { dedupeKey: true } })
          .catch(() => [] as { dedupeKey: string }[])
      : [];
  const alreadyWritten = new Set(existing.map((r) => r.dedupeKey));
  const fresh = rows.filter((r) => typeof r.dedupeKey === 'string' && !alreadyWritten.has(r.dedupeKey));
  voidedCount = fresh.filter((r) => r.status === 'REVERSED').length;
  if (fresh.length === 0) return { scanned: earnings.length, written: 0, skipped, voided: 0, held: 0 };

  // Hold anything the fraud lab is currently flagging. The row is written but
  // cannot be approved until the desk clears it.
  if (burstUserIds.size > 0 || sharedIps.size > 0) {
    const partnerIds = Array.from(new Set(fresh.map((r) => r.partnerId)));
    const holders = await prisma.partner.findMany({
      where: { id: { in: partnerIds } },
      select: { id: true, userId: true }
    });
    const events = await prisma.loginEvent.findMany({
      where: { userId: { in: holders.map((h) => h.userId) } },
      orderBy: { createdAt: 'desc' },
      select: { userId: true, ipMasked: true }
    });
    const lastIp = new Map<string, string | null>();
    for (const e of events) if (!lastIp.has(e.userId)) lastIp.set(e.userId, e.ipMasked);

    const holdByPartner = new Map<string, string>();
    for (const holder of holders) {
      if (burstUserIds.has(holder.userId)) {
        holdByPartner.set(holder.id, 'تسجيلات إحالة متلاحقة على حساب الشريك خلال 7 أيام');
        continue;
      }
      const ip = lastIp.get(holder.userId);
      if (ip && sharedIps.has(ip)) holdByPartner.set(holder.id, `شبكة مشتركة: ${ip}`);
    }
    const now = new Date();
    for (const row of fresh) {
      if (row.status === 'REVERSED') continue;
      const reason = holdByPartner.get(row.partnerId);
      if (reason) {
        row.holdReason = reason;
        row.heldAt = now;
        heldCount++;
      }
    }
  }

  const created = await prisma.commissionEntry.createMany({ data: fresh, skipDuplicates: true });
  return { scanned: earnings.length, written: created.count, skipped, voided: voidedCount, held: heldCount };
}

/**
 * Approves commission rows and pays them into the partner's points balance.
 * Each row is paid once: the ledger idempotency key is the row's own id.
 */
export async function approveCommissions(ids: string[], actorId: string) {
  const rows = await prisma.commissionEntry.findMany({
    where: { id: { in: ids }, status: 'PENDING' },
    include: { partner: { select: { id: true, code: true, userId: true, status: true } } }
  });

  let paid = 0;
  let inactive = 0;
  let held = 0;
  const paidByPartner = new Map<string, { code: string; amount: number; count: number }>();
  for (const row of rows) {
    if (row.holdReason && !row.holdResolvedAt) {
      // Under suspicion: never paid while it is held.
      held++;
      continue;
    }
    if (!commissionPayable(row.partner.status)) {
      // Never paid silently: the desk gets a count and a reason back.
      inactive++;
      continue;
    }
    await awardPoints({
      userId: row.partner.userId,
      amount: row.amountPoints,
      reason: 'COMMISSION',
      refType: 'commission',
      refId: row.id,
      note: `عمولة شريك · مستوى ${row.level} · ${row.basisPoints} نقطة أساس`,
      idempotencyKey: `commission:${row.id}`
    });
    await prisma.commissionEntry.update({
      where: { id: row.id },
      data: { status: 'APPROVED', approvedAt: new Date(), note: `${row.note ?? ''} · approved by ${actorId}`.trim() }
    });
    paid++;
    const seen = paidByPartner.get(row.partner.id) ?? { code: row.partner.code, amount: 0, count: 0 };
    seen.amount += row.amountPoints;
    seen.count += 1;
    paidByPartner.set(row.partner.id, seen);
  }
  for (const [partnerId, sum] of paidByPartner) {
    notifyPartner(partnerId, 'commission.paid', { code: sum.code, amountPoints: sum.amount, entries: sum.count });
  }
  const notFound = ids.length - rows.length;
  const parts: string[] = [];
  if (held > 0) parts.push(`${held} صف موقوف لحين مراجعة إشارة احتيال`);
  if (inactive > 0) parts.push(`${inactive} صف لحساب شريك مش مفعّل`);
  if (notFound > 0) parts.push(`${notFound} صف مش موجود أو مش مستحق`);
  return {
    paid,
    requested: ids.length,
    skippedHeld: held,
    skippedInactivePartner: inactive,
    skippedNotFound: notFound,
    note: parts.length > 0 ? `اتخطى ${parts.join(' و')}.` : null
  };
}

/** Cancels a pending commission. Approved rows are already paid and cannot be undone here. */
export async function reverseCommission(id: string, reason: string) {
  const row = await prisma.commissionEntry.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'العمولة مش موجودة.', 'COMMISSION_NOT_FOUND');
  if (row.status === 'APPROVED') throw new ApiError(409, 'العمولة دي اتعتمدت واتدفعت بالفعل.', 'ALREADY_PAID');
  return prisma.commissionEntry.update({
    where: { id },
    data: { status: 'REVERSED', note: `${row.note ?? ''} · ${reason}`.trim() }
  });
}

export type PartnerStats = {
  clicks: number;
  signups: number;
  members: number;
  activeMembers: number;
  pendingPoints: number;
  approvedPoints: number;
  reversedPoints: number;
};

export async function partnerStats(partnerId: string): Promise<PartnerStats> {
  const partner = await prisma.partner.findUnique({ where: { id: partnerId }, select: { userId: true } });
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [clicks, signups, members, activeMembers, sums] = await Promise.all([
    prisma.partnerClick.count({ where: { partnerId } }),
    prisma.partnerClick.count({ where: { partnerId, convertedUserId: { not: null } } }),
    partner ? prisma.user.count({ where: { referredById: partner.userId } }) : Promise.resolve(0),
    // Active in the last 30 days, by the same field the rest of the platform uses.
    partner
      ? prisma.user.count({ where: { referredById: partner.userId, lastActiveAt: { gte: since } } })
      : Promise.resolve(0),
    prisma.commissionEntry.groupBy({
      by: ['status'],
      where: { partnerId },
      _sum: { amountPoints: true }
    })
  ]);

  const byStatus = new Map(sums.map((s) => [s.status as CommissionStatus, s._sum.amountPoints ?? 0]));
  return {
    clicks,
    signups,
    members,
    activeMembers,
    pendingPoints: byStatus.get('PENDING') ?? 0,
    approvedPoints: byStatus.get('APPROVED') ?? 0,
    reversedPoints: byStatus.get('REVERSED') ?? 0
  };
}

/** Network totals for the admin view. */
export async function programTotals() {
  const [partners, pending, approved, clicks, signups] = await Promise.all([
    prisma.partner.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.commissionEntry.aggregate({ where: { status: 'PENDING' }, _sum: { amountPoints: true }, _count: { _all: true } }),
    prisma.commissionEntry.aggregate({ where: { status: 'APPROVED' }, _sum: { amountPoints: true }, _count: { _all: true } }),
    prisma.partnerClick.count(),
    prisma.partnerClick.count({ where: { convertedUserId: { not: null } } })
  ]);

  const byStatus = new Map(partners.map((p) => [p.status as PartnerStatus, p._count._all]));
  return {
    applied: byStatus.get('APPLIED') ?? 0,
    active: byStatus.get('ACTIVE') ?? 0,
    suspended: byStatus.get('SUSPENDED') ?? 0,
    pendingPoints: pending._sum.amountPoints ?? 0,
    pendingCount: pending._count._all,
    approvedPoints: approved._sum.amountPoints ?? 0,
    approvedCount: approved._count._all,
    clicks,
    signups
  };
}
