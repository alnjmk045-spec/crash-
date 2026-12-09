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

/**
 * The clock the platform's months turn over on. Egypt is the market, so a month
 * ends at midnight in Cairo and not two hours into the next day in UTC. This is
 * the single constant to change if that ever stops being true.
 */
export const TERMS_TIMEZONE = 'Africa/Cairo';

/** The wall clock in `timeZone` at `at`, to the second. */
function zoneParts(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second')
  };
}

/** How far ahead of UTC `timeZone` is at `at`, in milliseconds. */
function offsetMs(at: Date, timeZone: string): number {
  const p = zoneParts(at, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/**
 * The instant the wall clock in `timeZone` reads midnight on the first of
 * `month`. The offset is read twice because a zone can change it on the day the
 * month starts.
 */
function zonedMonthStart(year: number, month: number, timeZone: string): Date {
  const guess = Date.UTC(year, month - 1, 1, 0, 0, 0);
  let instant = guess - offsetMs(new Date(guess), timeZone);
  const settled = guess - offsetMs(new Date(instant), timeZone);
  if (settled !== instant) instant = settled;
  return new Date(instant);
}

/** Midnight at the start of the month `at` falls in, on the platform's clock. */
export function monthStart(at: Date): Date {
  const p = zoneParts(at, TERMS_TIMEZONE);
  return zonedMonthStart(p.year, p.month, TERMS_TIMEZONE);
}

/**
 * The first instant of the month after `at`, on the platform's clock. This is
 * what a change written today is stamped with: it cannot touch the month
 * already running.
 */
export function nextMonthStart(at: Date): Date {
  const p = zoneParts(at, TERMS_TIMEZONE);
  const year = p.month === 12 ? p.year + 1 : p.year;
  const month = p.month === 12 ? 1 : p.month + 1;
  return zonedMonthStart(year, month, TERMS_TIMEZONE);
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
