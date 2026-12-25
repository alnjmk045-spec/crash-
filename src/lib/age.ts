/**
 * Age in whole years on a given day.
 *
 * The 18+ gate at signup needs one plain rule: a member who has not yet had
 * their 18th birthday is refused, on the day itself they are still 17.
 */
export function ageInYears(dateOfBirth: Date, on: Date = new Date()): number {
  let age = on.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const month = on.getUTCMonth() - dateOfBirth.getUTCMonth();
  if (month < 0 || (month === 0 && on.getUTCDate() < dateOfBirth.getUTCDate())) age -= 1;
  return age;
}

/** Parses a YYYY-MM-DD string as a UTC midnight date, or null when it is not one. */
export function parseBirthDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  // Reject impossible days that Date silently rolls over (2024-02-31).
  if (date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

/**
 * The refusal a signup gets when the declared date puts the member under 18.
 * One sentence, in the site's voice, saying the rule and why the request was
 * refused. The signup route and the one-time confirmation share the opening so
 * a member never meets two different versions of the same rule.
 */
export const UNDER_AGE_MESSAGE =
  'إنشاء الحساب متاح لمن عمره 18 عامًا أو أكثر. التاريخ اللي أدخلته يوضّح أن العمر أقل من 18، فمش ممكن ننشئ الحساب.';

/**
 * The same rule on an account that already exists. The tail changes because
 * telling a signed-in member that we cannot create their account would read as
 * if the account they are using had been refused.
 */
export const UNDER_AGE_CONFIRM_MESSAGE =
  'إنشاء الحساب متاح لمن عمره 18 عامًا أو أكثر. التاريخ اللي أدخلته يوضّح أن العمر أقل من 18، فمش هينفع نأكد الحساب بالتاريخ ده.';

export type DeclaredAge =
  | { ok: true; date: Date; age: number }
  | { ok: false; code: 'INVALID_DOB' | 'UNDER_AGE'; message: string };

/**
 * One place that turns a declared YYYY-MM-DD into a decision: unusable dates are
 * refused, and a date that puts the member under 18 is refused with the rule.
 * Both the signup route and the confirmation route call this, so the two paths
 * cannot drift apart.
 */
export function declaredAge(value: string, on: Date = new Date()): DeclaredAge {
  const date = parseBirthDate(value);
  if (!date) return { ok: false, code: 'INVALID_DOB', message: 'تاريخ الميلاد غير صحيح' };
  const age = ageInYears(date, on);
  // A date in the future, or one older than any living person, is not a birth
  // date; it is a typo or a probe.
  if (age < 0 || age > 120) return { ok: false, code: 'INVALID_DOB', message: 'تاريخ الميلاد غير صحيح' };
  if (age < 18) return { ok: false, code: 'UNDER_AGE', message: UNDER_AGE_MESSAGE };
  return { ok: true, date, age };
}
