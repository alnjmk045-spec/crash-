/**
 * Dated commission terms.
 *
 * A terms change never applies retroactively: it is stamped with the first day
 * of the following month, and accrual asks this module which version was in
 * force at the instant the member earned the points. Pure functions only, so
 * the rule can be tested without a database.
 */

export type TermsRow = { ratesBps: number[]; monthlyCapPoints: number | null; effectiveFrom: Date };
export type ResolvedTerms = { rates: number[]; monthlyCap: number };

/** Midnight at the start of the month `at` falls in, in the server's local time. */
export function monthStart(at: Date): Date {
  const d = new Date(at);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * The first instant of the month after `at`. This is what a change written
 * today is stamped with: it cannot touch the month already running.
 */
export function nextMonthStart(at: Date): Date {
  const d = monthStart(at);
  d.setMonth(d.getMonth() + 1);
  return d;
}

/** The newest row that was already in force at `at`, or null. */
export function versionInForce<T extends { effectiveFrom: Date }>(rows: readonly T[], at: Date): T | null {
  let found: T | null = null;
  const when = at.getTime();
  for (const row of rows) {
    const stamp = row.effectiveFrom.getTime();
    if (stamp <= when && (!found || stamp > found.effectiveFrom.getTime())) found = row;
  }
  return found;
}

/**
 * Terms for one partner at one instant. Their own dated version wins level by
 * level, then the program's dated version, then the live settings. A short
 * rate list keeps the fallback for the levels it does not name, which is the
 * same merge the undated rule editor always did.
 */
export function termsAt(args: {
  at: Date;
  partnerVersions: readonly TermsRow[];
  programVersions: readonly TermsRow[];
  fallback: { rates: number[]; monthlyCap: number };
}): ResolvedTerms {
  const own = versionInForce(args.partnerVersions, args.at);
  const program = versionInForce(args.programVersions, args.at);
  const base = program?.ratesBps?.length ? program.ratesBps : args.fallback.rates;
  const rates = base.map((rate, index) => {
    const override = own?.ratesBps?.[index];
    return typeof override === 'number' && Number.isFinite(override) ? override : rate;
  });
  const cap = own?.monthlyCapPoints ?? program?.monthlyCapPoints ?? args.fallback.monthlyCap;
  return { rates, monthlyCap: cap };
}
