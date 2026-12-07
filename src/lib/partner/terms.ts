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
