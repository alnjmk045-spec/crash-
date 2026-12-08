import { AGREEMENT_VERSION, agreementHash } from './foundation';
import { AGREEMENT_TERMS_AR } from './terms-text';

/**
 * Server-side view of the partner agreement: the clauses (terms-text.ts, safe
 * to import from a client component) plus the version they belong to, which is
 * what gets hashed into the accepted agreement row.
 */
export { AGREEMENT_CLAUSES_AR, AGREEMENT_TERMS_AR } from './terms-text';
export { AGREEMENT_VERSION };

/** Fingerprint of the terms as they stand right now. */
export function currentTermsHash(): string {
  return agreementHash(AGREEMENT_VERSION, AGREEMENT_TERMS_AR);
}

export type AcceptanceProblem = 'AGREEMENT_VERSION_REQUIRED' | 'AGREEMENT_VERSION_STALE';

/**
 * Whether a submitted acceptance is usable. The applicant must send the version
 * the page actually displayed, and it has to be the version in force: a form
 * left open across a terms change would otherwise record agreement to text the
 * member never saw.
 */
export function termsAcceptanceProblem(submittedVersion: string | null | undefined): AcceptanceProblem | null {
  if (!submittedVersion) return 'AGREEMENT_VERSION_REQUIRED';
  if (submittedVersion !== AGREEMENT_VERSION) return 'AGREEMENT_VERSION_STALE';
  return null;
}
