import { createHash } from 'node:crypto';
import type { PartnerLevel, PartnerApplicationStatus } from '@prisma/client';

/**
 * Foundation for the V4.0 partner and agent network.
 *
 * The affiliate program that already ships (src/lib/partners.ts) pays points
 * commissions up to three levels deep, and it is live: Partner, PartnerClick,
 * CommissionEntry, the partner page, the admin desk and the accrual cron.
 * Nothing in here replaces it. This module adds the parts of the V4.0 spec the
 * program does not have yet: the five-level agent hierarchy, who may create
 * whom, the agreement a partner signs, and the states an application moves
 * through.
 *
 * Every function is pure, so the rules can be tested without a database and
 * cannot quietly drift away from the schema.
 */

/**
 * The five levels the spec names. DIRECTOR and MANAGER are the two legacy
 * values the live program already uses; they keep their exact meaning and rank
 * the same as the new master and senior agent, so existing rows need no
 * migration and no partner is re-ranked behind their back.
 */
export const SPEC_LEVELS = [
  'MASTER_AGENT',
  'SENIOR_AGENT',
  'AGENT',
  'SUB_AGENT',
  'PARTNER_MANAGER'
] as const;

export type SpecLevel = (typeof SPEC_LEVELS)[number];

/**
 * Rank of each level, highest first. A partner may only create a level with a
 * strictly lower rank, which is what makes the hierarchy a tree instead of a
 * mesh. PARTNER_MANAGER sits outside the ranking: it is the management role
 * that vets partners, it does not sit in the downline and it earns nothing from
 * the levels below it.
 */
export const LEVEL_RANK: Record<PartnerLevel, number> = {
  DIRECTOR: 4,
  MASTER_AGENT: 4,
  MANAGER: 3,
  SENIOR_AGENT: 3,
  AGENT: 2,
  SUB_AGENT: 1,
  PARTNER_MANAGER: 0
};

/** Ranks that can sit in a downline and therefore earn commission from it. */
export function earnsFromDownline(level: PartnerLevel): boolean {
  return level !== 'PARTNER_MANAGER';
}

/** Rank of a level, or 0 for anything unknown. */
export function rankOf(level: PartnerLevel | string): number {
  return LEVEL_RANK[level as PartnerLevel] ?? 0;
}

/**
 * Levels a partner of this level may create. Strictly lower rank, never the
 * management role, so nobody can mint a partner manager through the API.
 */
export function allowedChildLevels(level: PartnerLevel): PartnerLevel[] {
  if (level === 'PARTNER_MANAGER') {
    return ['MASTER_AGENT', 'SENIOR_AGENT', 'AGENT', 'SUB_AGENT'];
  }
  const rank = rankOf(level);
  return (Object.keys(LEVEL_RANK) as PartnerLevel[])
    .filter((candidate) => candidate !== 'PARTNER_MANAGER' && rankOf(candidate) < rank)
    .sort((a, b) => rankOf(b) - rankOf(a));
}

/**
 * Whether `actor` may create a partner at `target`. The management role may
 * create any working level; everyone else may create only a strictly lower
 * one. Self-creation and sideways creation are refused.
 */
export function canCreateSubPartner(actor: PartnerLevel, target: PartnerLevel): boolean {
  if (!earnsFromDownline(target)) return false;
  if (actor === 'PARTNER_MANAGER') return true;
  if (actor === target) return false;
  return rankOf(target) < rankOf(actor);
}

/**
 * How deep the tree may go below a partner, counted in partners created. This
 * mirrors the commission engine's three payable levels: a fourth level down
 * would be a partner who can never be paid, so it is refused up front.
 */
export const MAX_TREE_DEPTH = 3;

/** True when a partner at `depthBelowRoot` (1 = direct child) may still create. */
export function depthAllows(depthBelowRoot: number): boolean {
  return Number.isInteger(depthBelowRoot) && depthBelowRoot >= 1 && depthBelowRoot < MAX_TREE_DEPTH;
}

/** Every state an application can move to, from every state. */
export const APPLICATION_TRANSITIONS: Record<PartnerApplicationStatus, PartnerApplicationStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WITHDRAWN'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'WITHDRAWN'],
  APPROVED: [],
  REJECTED: [],
  WITHDRAWN: []
};

/** Whether an application may move from one state to another. */
export function canTransitionApplication(
  from: PartnerApplicationStatus,
  to: PartnerApplicationStatus
): boolean {
  return (APPLICATION_TRANSITIONS[from] ?? []).includes(to);
}

/** States that end the application and cannot be reopened. */
export function isFinalApplicationStatus(status: PartnerApplicationStatus): boolean {
  return (APPLICATION_TRANSITIONS[status] ?? []).length === 0;
}

/**
 * Version of the partner agreement. Bump it whenever the terms change: the
 * accepted version is stored per partner, so a change is visible instead of
 * silently applying to people who agreed to something else.
 *
 * The constant itself lives in terms-text.ts so the partner page (a client
 * component) can send the exact version it displayed. This re-export keeps the
 * server modules that already import it from here working unchanged.
 */
export { AGREEMENT_VERSION } from './terms-text';

/**
 * Fingerprint of the exact terms text that was accepted. Stored with the
 * agreement so an accepted version can be proven later even if the page copy
 * is edited.
 */
export function agreementHash(version: string, terms: string): string {
  return createHash('sha256').update(`${version}\n${terms.trim()}`).digest('hex');
}

/** Arabic labels for the levels, used by the partner and admin screens. */
export const LEVEL_LABELS_AR: Record<PartnerLevel, string> = {
  DIRECTOR: 'مدير شبكة',
  MANAGER: 'مدير',
  MASTER_AGENT: 'ماستر إيجنت',
  SENIOR_AGENT: 'سينيور إيجنت',
  AGENT: 'وكيل',
  SUB_AGENT: 'وكيل فرعي',
  PARTNER_MANAGER: 'مدير شركاء'
};

/** Arabic labels for application states. */
export const APPLICATION_LABELS_AR: Record<PartnerApplicationStatus, string> = {
  SUBMITTED: 'طلب مقدم',
  UNDER_REVIEW: 'تحت المراجعة',
  APPROVED: 'مقبول',
  REJECTED: 'مرفوض',
  WITHDRAWN: 'مسحوب'
};
