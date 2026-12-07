import type { PartnerLevel } from '@prisma/client';
import { allowedChildLevels, earnsFromDownline, rankOf } from './foundation';

/**
 * What each level of the network may do, as data.
 *
 * Two powers are false for every level and there is no way to turn them on:
 * a partner never approves another partner, and a partner never moves points.
 * Approval belongs to the staff desk, and points move only through the points
 * engine. Keeping them in the matrix as explicit `false` values means a future
 * level cannot be added without deciding about them.
 */
export type LevelPowers = {
  /** Levels this partner may create beneath themselves. */
  createLevels: PartnerLevel[];
  /** May suspend or reactivate a partner directly beneath them. */
  suspendChildren: boolean;
  /** May see the per-child numbers (clicks, signups, commissions). */
  viewChildStats: boolean;
  /** May set a commission rule for a child. */
  setChildTerms: boolean;
  /** Always false: partner approval is a staff action. */
  approvePartners: false;
  /** Always false: points move through the points engine only. */
  movePoints: false;
};

function powers(level: PartnerLevel): LevelPowers {
  const createLevels = allowedChildLevels(level);
  return {
    createLevels,
    suspendChildren: createLevels.length > 0,
    viewChildStats: createLevels.length > 0,
    setChildTerms: rankOf(level) >= 3,
    approvePartners: false,
    movePoints: false
  };
}

export const LEVEL_POWERS: Record<PartnerLevel, LevelPowers> = {
  DIRECTOR: powers('DIRECTOR'),
  MANAGER: powers('MANAGER'),
  MASTER_AGENT: powers('MASTER_AGENT'),
  SENIOR_AGENT: powers('SENIOR_AGENT'),
  AGENT: powers('AGENT'),
  SUB_AGENT: powers('SUB_AGENT'),
  PARTNER_MANAGER: powers('PARTNER_MANAGER')
};

/** Powers for a level, defaulting to the least privileged set. */
export function powersFor(level: PartnerLevel | string): LevelPowers {
  return LEVEL_POWERS[level as PartnerLevel] ?? LEVEL_POWERS.SUB_AGENT;
}

/**
 * Whether `actor` may suspend or reactivate `target`. Direct children only:
 * an agent manages the people they created, not the whole branch beneath them,
 * and never themselves.
 */
export function canSuspendChild(actor: PartnerLevel, target: PartnerLevel): boolean {
  if (!earnsFromDownline(target)) return false;
  if (!powersFor(actor).suspendChildren) return false;
  return rankOf(target) < rankOf(actor);
}
