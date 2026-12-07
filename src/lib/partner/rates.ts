/**
 * Commission rate math, kept free of imports so both the accrual job
 * (src/lib/partners.ts) and the admin rule editor can use it without a cycle.
 */

/** Highest rate the editor may set, in basis points (50%). */
export const MAX_RATE_BPS = 5000;

/** Deepest level the program pays. Mirrors COMMISSION_RATES_BPS in partners.ts. */
export const MAX_RATE_LEVELS = 3;

export type EffectiveTerms = { rates: number[]; monthlyCap: number };

/** Cleans a rate list: whole basis points, 0 to 5000, at most the program depth. */
export function cleanRates(raw: number[] | null | undefined): number[] {
  if (!raw || raw.length === 0) return [];
  return raw
    .slice(0, MAX_RATE_LEVELS)
    .map((n) => Math.trunc(n))
    .map((n) => (Number.isFinite(n) && n >= 0 ? Math.min(n, MAX_RATE_BPS) : 0));
}

/**
 * Merges a partner's own rule over the program defaults. A short or empty rate
 * list falls back per level, so a partner can override level one only and keep
 * the defaults below it.
 */
export function effectiveTerms(
  defaults: { rates: number[]; monthlyCap: number },
  rule: { ratesBps?: number[] | null; monthlyCapPoints?: number | null } | null | undefined
): EffectiveTerms {
  const override = cleanRates(rule?.ratesBps ?? null);
  const rates = defaults.rates.map((rate, index) => {
    const value = override[index];
    return typeof value === 'number' && Number.isFinite(value) ? value : rate;
  });
  const cap = rule?.monthlyCapPoints;
  const monthlyCap =
    typeof cap === 'number' && Number.isFinite(cap) && cap > 0 ? Math.trunc(cap) : defaults.monthlyCap;
  return { rates, monthlyCap };
}
