import type { PartnerLevel, PartnerStatus } from '@prisma/client';
import { prisma } from '../db';
import { ApiError } from '../http';
import { ensureReferralCode } from '../referral';
import { PARTNER_AGENTS_ENABLED } from '../feature-flags';
import {
  AGREEMENT_VERSION,
  MAX_TREE_DEPTH,
  agreementHash,
  canCreateSubPartner,
  depthAllows,
  rankOf
} from './foundation';
import { canSuspendChild, powersFor } from './level-permissions';
import { AGREEMENT_CLAUSES_AR } from './terms-text';
import { notifyPartner } from './webhooks';

/**
 * The agent hierarchy: who may create whom, how deep the tree goes, and the
 * agreement a partner must have accepted before their account can go live.
 *
 * Nothing here approves anybody. A sub-agent created by another partner is
 * written as APPLIED, exactly like someone who applied on their own, and it
 * waits for the staff desk. Nothing here moves points either.
 */

/** Terms text hashed into the agreement row, so an accepted version can be proven. */
export function currentTermsText(): string {
  return AGREEMENT_CLAUSES_AR.join('\n');
}

/** Whether this partner has accepted the current agreement version. */
export async function hasAcceptedCurrentAgreement(partnerId: string, version = AGREEMENT_VERSION) {
  const row = await prisma.partnerAgreement.findUnique({
    where: { partnerId_version: { partnerId, version } },
    select: { id: true }
  });
  return Boolean(row);
}

/** Depth of a partner below the root of its tree: 0 for a root partner. */
export async function depthOf(partnerId: string): Promise<number> {
  let depth = 0;
  let current: string | null = partnerId;
  const seen = new Set<string>();
  while (current && depth <= 10) {
    if (seen.has(current)) break;
    seen.add(current);
    const row: { parentId: string | null } | null = await prisma.partner.findUnique({
      where: { id: current },
      select: { parentId: true }
    });
    if (!row || !row.parentId) break;
    depth += 1;
    current = row.parentId;
  }
  return depth;
}

export type NetworkNode = {
  id: string;
  username: string;
  level: PartnerLevel;
  status: PartnerStatus;
  createdAt: Date;
  children: NetworkNode[];
  stats?: ChildStats | null;
};

/** The tree below a partner, at most the payable depth. */
export async function networkFor(partnerId: string): Promise<NetworkNode[]> {
  const rows = await prisma.partner.findMany({
    where: { parentId: partnerId },
    orderBy: { createdAt: 'asc' },
    take: 200,
    include: { user: { select: { username: true } } }
  });
  const nodes: NetworkNode[] = [];
  for (const row of rows) {
    const children = MAX_TREE_DEPTH > 1 ? await networkFor(row.id) : [];
    nodes.push({
      id: row.id,
      username: row.user.username,
      level: row.level,
      status: row.status,
      createdAt: row.createdAt,
      children: children.slice(0, 50)
    });
  }
  return nodes;
}

export type ChildStats = { clicks: number; signups: number; pendingPoints: number; paidPoints: number };

/**
 * Numbers for every partner in a tree: clicks, signups, and what each of them
 * has earned. One query per measure for the whole tree, not per row.
 */
export async function statsForPartners(partnerIds: string[]): Promise<Map<string, ChildStats>> {
  const out = new Map<string, ChildStats>();
  if (partnerIds.length === 0) return out;
  const [clicks, signups, sums] = await Promise.all([
    prisma.partnerClick.groupBy({
      by: ['partnerId'],
      where: { partnerId: { in: partnerIds } },
      _count: { _all: true }
    }),
    prisma.partnerClick.groupBy({
      by: ['partnerId'],
      where: { partnerId: { in: partnerIds }, convertedUserId: { not: null } },
      _count: { _all: true }
    }),
    prisma.commissionEntry.groupBy({
      by: ['partnerId', 'status'],
      where: { partnerId: { in: partnerIds } },
      _sum: { amountPoints: true }
    })
  ]);
  for (const id of partnerIds) out.set(id, { clicks: 0, signups: 0, pendingPoints: 0, paidPoints: 0 });
  for (const row of clicks) {
    const cur = out.get(row.partnerId);
    if (cur) cur.clicks = row._count._all;
  }
  for (const row of signups) {
    const cur = out.get(row.partnerId);
    if (cur) cur.signups = row._count._all;
  }
  for (const row of sums) {
    const cur = out.get(row.partnerId);
    if (!cur) continue;
    const amount = row._sum.amountPoints ?? 0;
    if (row.status === 'PENDING') cur.pendingPoints += amount;
    if (row.status === 'APPROVED') cur.paidPoints += amount;
  }
  return out;
}

/** Every id in a tree, for one stats query. */
function treeIds(nodes: NetworkNode[]): string[] {
  const ids: string[] = [];
  for (const node of nodes) {
    ids.push(node.id, ...treeIds(node.children));
  }
  return ids;
}

/** The tree with each node carrying its own numbers. */
export async function networkWithStats(partnerId: string): Promise<NetworkNode[]> {
  const nodes = await networkFor(partnerId);
  const stats = await statsForPartners(treeIds(nodes));
  const apply = (list: NetworkNode[]): NetworkNode[] =>
    list.map((node) => ({ ...node, stats: stats.get(node.id) ?? null, children: apply(node.children) }));
  return apply(nodes);
}

/** What the signed-in partner may do, for the partner page. */
export async function agentPowersFor(partnerId: string) {
  const partner = await prisma.partner.findUnique({
    where: { id: partnerId },
    select: { level: true, status: true }
  });
  if (!partner) return null;
  const powers = powersFor(partner.level);
  const depth = await depthOf(partnerId);
  const accepted = await hasAcceptedCurrentAgreement(partnerId);
  return {
    level: partner.level,
    status: partner.status,
    createLevels: PARTNER_AGENTS_ENABLED && partner.status === 'ACTIVE' && accepted && depthAllows(depth + 1) ? powers.createLevels : [],
    suspendChildren: powers.suspendChildren && partner.status === 'ACTIVE',
    viewChildStats: powers.viewChildStats,
    depth,
    acceptedAgreement: accepted
  };
}

/**
 * Creates a partner beneath the actor. The new account is APPLIED: it earns
 * nothing and shows nothing until the person accepts the agreement and the
 * desk approves them.
 */
export async function createSubAgent(input: {
  actorUserId: string;
  username: string;
  level: PartnerLevel;
  note?: string;
}) {
  if (!PARTNER_AGENTS_ENABLED) {
    throw new ApiError(403, 'شبكة الوكلاء متوقفة حالياً.', 'AGENTS_DISABLED');
  }

  const actor = await prisma.partner.findUnique({
    where: { userId: input.actorUserId },
    select: { id: true, level: true, status: true }
  });
  if (!actor) throw new ApiError(403, 'لازم تكون شريك أول.', 'NOT_A_PARTNER');
  if (actor.status !== 'ACTIVE') throw new ApiError(403, 'حسابك مش مفعّل.', 'PARTNER_INACTIVE');
  if (!canCreateSubPartner(actor.level, input.level)) {
    throw new ApiError(403, 'مش مسموح لك تنشئ المستوى ده.', 'LEVEL_NOT_ALLOWED');
  }
  if (!(await hasAcceptedCurrentAgreement(actor.id))) {
    throw new ApiError(403, 'لازم تقبل اتفاقية الشراكة الأول.', 'AGREEMENT_REQUIRED');
  }
  const depth = await depthOf(actor.id);
  if (!depthAllows(depth + 1)) {
    throw new ApiError(409, 'الشجرة وصلت لأقصى عمق ممكن.', 'DEPTH_LIMIT');
  }

  const username = input.username.trim();
  if (username.length < 3) throw new ApiError(400, 'اكتب اسم المستخدم صح.', 'BAD_USERNAME');

  const user = await prisma.user.findFirst({
    where: { username: { equals: username, mode: 'insensitive' } },
    select: { id: true, username: true, partner: { select: { id: true } } }
  });
  if (!user) throw new ApiError(404, 'مفيش عضو بالاسم ده.', 'USER_NOT_FOUND');
  if (user.partner) throw new ApiError(409, 'العضو ده شريك بالفعل.', 'ALREADY_PARTNER');

  const code = await ensureReferralCode(user.id);
  const partner = await prisma.partner.create({
    data: {
      userId: user.id,
      code,
      level: input.level,
      parentId: actor.id,
      status: 'APPLIED',
      note: input.note?.trim().slice(0, 300) || null
    },
    select: { id: true, code: true, level: true, status: true, userId: true }
  });
  return { partner, username: user.username };
}

/**
 * Suspends or reactivates a direct child. Only the partner who created them, or
 * a higher level with the same power, may do this; the reason is stored so the
 * child and the desk can see why.
 */
export async function setChildStatus(input: {
  actorUserId: string;
  childId: string;
  status: 'SUSPENDED' | 'ACTIVE';
  reason?: string;
}) {
  if (!PARTNER_AGENTS_ENABLED) {
    throw new ApiError(403, 'شبكة الوكلاء متوقفة حالياً.', 'AGENTS_DISABLED');
  }
  const actor = await prisma.partner.findUnique({
    where: { userId: input.actorUserId },
    select: { id: true, level: true, status: true }
  });
  if (!actor || actor.status !== 'ACTIVE') throw new ApiError(403, 'حسابك مش مفعّل.', 'PARTNER_INACTIVE');

  const child = await prisma.partner.findUnique({
    where: { id: input.childId },
    select: { id: true, parentId: true, level: true, status: true }
  });
  if (!child) throw new ApiError(404, 'الشريك مش موجود.', 'PARTNER_NOT_FOUND');
  if (child.parentId !== actor.id) throw new ApiError(403, 'ده مش وكيل تابع لك مباشرة.', 'NOT_YOUR_CHILD');
  if (!canSuspendChild(actor.level, child.level)) {
    throw new ApiError(403, 'مش مسموح لك توقف المستوى ده.', 'LEVEL_NOT_ALLOWED');
  }
  if (child.status === input.status) return child;

  const reason = input.reason?.trim().slice(0, 200);
  return prisma.partner.update({
    where: { id: child.id },
    data: {
      status: input.status,
      note: reason ? `${input.status === 'SUSPENDED' ? 'إيقاف' : 'تفعيل'} بواسطة الشريك: ${reason}` : undefined
    },
    select: { id: true, status: true }
  });
}

/**
 * Records the signed-in partner's acceptance of the current agreement. Used by
 * a partner created beneath someone else, who never filled in the apply form.
 */
export async function acceptAgreement(input: { userId: string; ip?: string | null }) {
  const partner = await prisma.partner.findUnique({
    where: { userId: input.userId },
    select: { id: true }
  });
  if (!partner) throw new ApiError(404, 'مفيش حساب شراكة على العضو ده.', 'NOT_A_PARTNER');
  const existing = await prisma.partnerAgreement.findUnique({
    where: { partnerId_version: { partnerId: partner.id, version: AGREEMENT_VERSION } },
    select: { id: true }
  });
  if (existing) return existing;

  return prisma.partnerAgreement.create({
    data: {
      partnerId: partner.id,
      version: AGREEMENT_VERSION,
      termsHash: agreementHash(AGREEMENT_VERSION, currentTermsText()),
      acceptedIpHash: input.ip
        ? agreementHash('ip', String(input.ip).split(',')[0].trim())
        : null
    },
    select: { id: true }
  });
}

/**
 * Turns a partner account live from the desk. A partner created beneath
 * another partner must have signed the agreement first, whichever button the
 * desk uses: activation and approval are two doors to the same state.
 */
export async function activatePartner(partnerId: string) {
  const partner = await prisma.partner.findUnique({
    where: { id: partnerId },
    select: { id: true, parentId: true, status: true }
  });
  if (!partner) throw new ApiError(404, 'الشريك مش موجود.', 'PARTNER_NOT_FOUND');
  if (partner.status === 'ACTIVE') return { id: partner.id, status: partner.status };
  if (partner.parentId && !(await hasAcceptedCurrentAgreement(partner.id))) {
    throw new ApiError(409, 'الشريك ده لسه مقبلش الاتفاقية.', 'AGREEMENT_REQUIRED');
  }
  const row = await prisma.partner.update({
    where: { id: partner.id },
    data: { status: 'ACTIVE' },
    select: { id: true, status: true, code: true, level: true }
  });
  if (partner.parentId) notifyPartner(partner.parentId, 'agent.joined', { code: row.code, level: row.level });
  return { id: row.id, status: row.status };
}

/** Levels a partner of this level may create, for the UI. */
export function creatableLevels(level: PartnerLevel): PartnerLevel[] {
  return powersFor(level).createLevels;
}

/** Rank helper re-exported for the screens. */
export { rankOf };
