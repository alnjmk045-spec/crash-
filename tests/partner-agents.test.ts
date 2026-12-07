import { describe, expect, it } from 'vitest';
import type { PartnerLevel } from '@prisma/client';
import { LEVEL_POWERS, canSuspendChild, powersFor } from '@/lib/partner/level-permissions';
import { canCreateSubPartner, depthAllows, MAX_TREE_DEPTH } from '@/lib/partner/foundation';

const LEVELS: PartnerLevel[] = [
  'DIRECTOR',
  'MANAGER',
  'AGENT',
  'MASTER_AGENT',
  'SENIOR_AGENT',
  'SUB_AGENT',
  'PARTNER_MANAGER'
];

describe('level powers', () => {
  it('never lets any level approve a partner or move points', () => {
    for (const level of LEVELS) {
      expect(LEVEL_POWERS[level].approvePartners).toBe(false);
      expect(LEVEL_POWERS[level].movePoints).toBe(false);
    }
  });

  it('gives a director the levels beneath it, but not another director', () => {
    const levels = LEVEL_POWERS.DIRECTOR.createLevels;
    expect(levels).toContain('AGENT');
    expect(levels).toContain('SUB_AGENT');
    expect(levels).not.toContain('DIRECTOR');
    expect(levels).not.toContain('MASTER_AGENT');
    expect(levels).not.toContain('PARTNER_MANAGER');
  });

  it('lets an agent create only sub-agents, and a sub-agent nothing', () => {
    expect(LEVEL_POWERS.AGENT.createLevels).toEqual(['SUB_AGENT']);
    expect(LEVEL_POWERS.SUB_AGENT.createLevels).toEqual([]);
    expect(LEVEL_POWERS.SUB_AGENT.suspendChildren).toBe(false);
  });

  it('lets the management role create working levels but never another manager', () => {
    const levels = LEVEL_POWERS.PARTNER_MANAGER.createLevels;
    expect(levels).toContain('AGENT');
    expect(levels).not.toContain('PARTNER_MANAGER');
    expect(LEVEL_POWERS.PARTNER_MANAGER.movePoints).toBe(false);
  });

  it('reserves commission terms for the senior levels', () => {
    expect(LEVEL_POWERS.MASTER_AGENT.setChildTerms).toBe(true);
    expect(LEVEL_POWERS.SENIOR_AGENT.setChildTerms).toBe(true);
    expect(LEVEL_POWERS.AGENT.setChildTerms).toBe(false);
    expect(LEVEL_POWERS.SUB_AGENT.setChildTerms).toBe(false);
  });

  it('falls back to the least privileged powers for an unknown level', () => {
    expect(powersFor('NOPE').createLevels).toEqual([]);
    expect(powersFor('NOPE').suspendChildren).toBe(false);
  });
});

describe('suspending a child', () => {
  it('allows a partner to suspend a strictly lower level', () => {
    expect(canSuspendChild('DIRECTOR', 'AGENT')).toBe(true);
    expect(canSuspendChild('AGENT', 'SUB_AGENT')).toBe(true);
    expect(canSuspendChild('SENIOR_AGENT', 'SUB_AGENT')).toBe(true);
  });

  it('refuses sideways, upward, and from the bottom level', () => {
    expect(canSuspendChild('AGENT', 'AGENT')).toBe(false);
    expect(canSuspendChild('AGENT', 'MANAGER')).toBe(false);
    expect(canSuspendChild('SUB_AGENT', 'SUB_AGENT')).toBe(false);
    expect(canSuspendChild('DIRECTOR', 'MASTER_AGENT')).toBe(false);
  });

  it('refuses the management role as a target', () => {
    expect(canSuspendChild('DIRECTOR', 'PARTNER_MANAGER')).toBe(false);
  });
});

describe('creating a sub-partner', () => {
  it('requires a strictly lower level for a working partner', () => {
    expect(canCreateSubPartner('AGENT', 'SUB_AGENT')).toBe(true);
    expect(canCreateSubPartner('AGENT', 'AGENT')).toBe(false);
    expect(canCreateSubPartner('SUB_AGENT', 'SUB_AGENT')).toBe(false);
    expect(canCreateSubPartner('MANAGER', 'AGENT')).toBe(true);
  });

  it('lets the management role create working levels but never itself', () => {
    expect(canCreateSubPartner('PARTNER_MANAGER', 'AGENT')).toBe(true);
    expect(canCreateSubPartner('PARTNER_MANAGER', 'PARTNER_MANAGER')).toBe(false);
  });

  it('stops the tree at the payable depth', () => {
    expect(MAX_TREE_DEPTH).toBe(3);
    expect(depthAllows(1)).toBe(true);
    expect(depthAllows(2)).toBe(true);
    expect(depthAllows(3)).toBe(false);
    expect(depthAllows(0)).toBe(false);
  });
});
