import { describe, expect, it } from 'vitest';
import { AGREEMENT_CLAUSES_AR, AGREEMENT_TERMS_AR } from '@/lib/partner/terms-text';
import { AGREEMENT_VERSION, currentTermsHash, termsAcceptanceProblem } from '@/lib/partner/terms';
import { agreementHash, isFinalApplicationStatus } from '@/lib/partner/foundation';

describe('partner agreement text', () => {
  it('has one non-empty clause per line', () => {
    expect(AGREEMENT_CLAUSES_AR.length).toBe(9);
    for (const clause of AGREEMENT_CLAUSES_AR) {
      expect(clause.trim().length).toBeGreaterThan(10);
    }
    expect(AGREEMENT_TERMS_AR.split('\n')).toHaveLength(AGREEMENT_CLAUSES_AR.length);
  });

  it('states only what the engine already pays', () => {
    const all = AGREEMENT_TERMS_AR;
    // The three accrual rates, the monthly cap and the redemption floor are the
    // live numbers in src/lib/partners.ts and the points rules.
    expect(all).toContain('10%');
    expect(all).toContain('3%');
    expect(all).toContain('1%');
    expect(all).toContain('50,000');
    expect(all).toContain('5,000');
  });

  it('hashes to the same fingerprint the server stores', () => {
    const hash = currentTermsHash();
    expect(hash).toBe(agreementHash(AGREEMENT_VERSION, AGREEMENT_TERMS_AR));
    expect(hash).toHaveLength(64);
  });

  it('changes fingerprint when a clause changes', () => {
    const edited = `${AGREEMENT_TERMS_AR}\nبند جديد.`;
    expect(agreementHash(AGREEMENT_VERSION, edited)).not.toBe(currentTermsHash());
  });
});

describe('re-applying after a decision', () => {
  it('treats a refusal as final for that application, so a new one can be filed', () => {
    // openApplicationFor() returns only applications that are not final, which
    // is what lets a refused member submit a fresh application.
    expect(isFinalApplicationStatus('REJECTED')).toBe(true);
    expect(isFinalApplicationStatus('APPROVED')).toBe(true);
    expect(isFinalApplicationStatus('SUBMITTED')).toBe(false);
    expect(isFinalApplicationStatus('UNDER_REVIEW')).toBe(false);
  });
});

describe('the acceptance a request must carry', () => {
  it('is the version in force', () => {
    expect(AGREEMENT_VERSION).toBe('2026-12-08-v2');
    expect(termsAcceptanceProblem(AGREEMENT_VERSION)).toBeNull();
  });

  it('is refused when missing, so a request cannot record agreement it never had', () => {
    expect(termsAcceptanceProblem(undefined)).toBe('AGREEMENT_VERSION_REQUIRED');
    expect(termsAcceptanceProblem('')).toBe('AGREEMENT_VERSION_REQUIRED');
  });

  it('is refused when stale, so a form left open across a terms change cannot sign the new text', () => {
    expect(termsAcceptanceProblem('2026-12-07-v1')).toBe('AGREEMENT_VERSION_STALE');
  });
});

describe('what the amended clauses now say', () => {
  it('lists the exclusions the engine actually applies, not just four', () => {
    const clause = AGREEMENT_CLAUSES_AR[2];
    for (const term of ['مكافأة التسجيل', 'البونص اليومي', 'مكافآت الإحالة', 'تعديلات الإدارة', 'العمولة نفسها']) {
      expect(clause).toContain(term);
    }
  });

  it('states the owner exemption on dual approval instead of promising an absolute', () => {
    const clause = AGREEMENT_CLAUSES_AR[6];
    expect(clause).toContain('موافقة مزدوجة');
    expect(clause).toContain('مالك المنصة');
  });
});
