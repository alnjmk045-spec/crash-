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
