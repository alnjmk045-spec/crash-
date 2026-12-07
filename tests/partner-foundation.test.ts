import { describe, expect, it } from 'vitest';
import {
  AGREEMENT_VERSION,
  APPLICATION_LABELS_AR,
  APPLICATION_TRANSITIONS,
  LEVEL_LABELS_AR,
  LEVEL_RANK,
  MAX_TREE_DEPTH,
  SPEC_LEVELS,
  agreementHash,
  allowedChildLevels,
  canCreateSubPartner,
  canTransitionApplication,
  depthAllows,
  earnsFromDownline,
  isFinalApplicationStatus,
  rankOf
} from '@/lib/partner/foundation';
import { LEVEL_LABELS, STATUS_LABELS, subPartnerDepth } from '@/lib/partners';

describe('partner hierarchy', () => {
  it('ranks every level the schema knows', () => {
    for (const level of Object.keys(LEVEL_RANK)) {
      expect(LEVEL_LABELS[level as keyof typeof LEVEL_LABELS]).toBeTruthy();
      expect(LEVEL_LABELS_AR[level as keyof typeof LEVEL_LABELS_AR]).toBeTruthy();
    }
  });

  it('keeps the legacy levels ranked with their new equivalents', () => {
    expect(rankOf('DIRECTOR')).toBe(rankOf('MASTER_AGENT'));
    expect(rankOf('MANAGER')).toBe(rankOf('SENIOR_AGENT'));
    expect(rankOf('AGENT')).toBeGreaterThan(rankOf('SUB_AGENT'));
  });

  it('never lets a partner create an equal or higher level', () => {
    for (const actor of SPEC_LEVELS.filter((l) => l !== 'PARTNER_MANAGER')) {
      for (const target of SPEC_LEVELS) {
        if (canCreateSubPartner(actor, target)) {
          expect(rankOf(target)).toBeLessThan(rankOf(actor));
        }
      }
    }
    expect(canCreateSubPartner('AGENT', 'AGENT')).toBe(false);
    expect(canCreateSubPartner('SUB_AGENT', 'AGENT')).toBe(false);
  });

  it('never lets anyone mint a partner manager', () => {
    for (const actor of SPEC_LEVELS) {
      expect(canCreateSubPartner(actor, 'PARTNER_MANAGER')).toBe(false);
    }
    expect(allowedChildLevels('MASTER_AGENT')).not.toContain('PARTNER_MANAGER');
  });

  it('lets the management role create any working level', () => {
    for (const target of SPEC_LEVELS.filter((l) => l !== 'PARTNER_MANAGER')) {
      expect(canCreateSubPartner('PARTNER_MANAGER', target)).toBe(true);
    }
  });

  it('does not count the management role as a downline level', () => {
    expect(earnsFromDownline('PARTNER_MANAGER')).toBe(false);
    expect(earnsFromDownline('AGENT')).toBe(true);
  });

  it('stops the tree at the depth the commission engine pays', () => {
    expect(depthAllows(0)).toBe(false);
    expect(depthAllows(1)).toBe(true);
    expect(depthAllows(MAX_TREE_DEPTH)).toBe(false);
  });

  it('matches the depth the live program already allows', () => {
    expect(subPartnerDepth('MASTER_AGENT')).toBe(subPartnerDepth('DIRECTOR'));
    expect(subPartnerDepth('SENIOR_AGENT')).toBe(subPartnerDepth('MANAGER'));
    expect(subPartnerDepth('SUB_AGENT')).toBe(0);
  });
});

describe('partner applications', () => {
  it('moves only along the allowed transitions', () => {
    expect(canTransitionApplication('SUBMITTED', 'UNDER_REVIEW')).toBe(true);
    expect(canTransitionApplication('SUBMITTED', 'APPROVED')).toBe(true);
    expect(canTransitionApplication('APPROVED', 'SUBMITTED')).toBe(false);
    expect(canTransitionApplication('REJECTED', 'APPROVED')).toBe(false);
    expect(canTransitionApplication('WITHDRAWN', 'UNDER_REVIEW')).toBe(false);
  });

  it('treats decided applications as final', () => {
    expect(isFinalApplicationStatus('APPROVED')).toBe(true);
    expect(isFinalApplicationStatus('REJECTED')).toBe(true);
    expect(isFinalApplicationStatus('SUBMITTED')).toBe(false);
  });

  it('has a label for every state and every transition target', () => {
    for (const [from, targets] of Object.entries(APPLICATION_TRANSITIONS)) {
      expect(APPLICATION_LABELS_AR[from as keyof typeof APPLICATION_LABELS_AR]).toBeTruthy();
      for (const to of targets) {
        expect(APPLICATION_LABELS_AR[to as keyof typeof APPLICATION_LABELS_AR]).toBeTruthy();
      }
    }
  });

  it('labels the refused status the new enum value added', () => {
    expect(STATUS_LABELS.REJECTED).toBeTruthy();
  });
});

describe('partner agreement', () => {
  it('fingerprints the exact terms text that was accepted', () => {
    const a = agreementHash(AGREEMENT_VERSION, 'بنود الاتفاق');
    const b = agreementHash(AGREEMENT_VERSION, 'بنود الاتفاق');
    const c = agreementHash(AGREEMENT_VERSION, 'بنود الاتفاق المعدلة');
    const d = agreementHash('2027-01-01-v1', 'بنود الاتفاق');
    expect(a).toHaveLength(64);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toBe(d);
  });

  it('ignores trailing whitespace so a reformatted page is the same agreement', () => {
    expect(agreementHash(AGREEMENT_VERSION, 'بنود الاتفاق\n\n')).toBe(
      agreementHash(AGREEMENT_VERSION, '  بنود الاتفاق  ')
    );
  });
});
