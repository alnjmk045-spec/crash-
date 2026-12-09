/**
 * One way to write a number a member is meant to trust.
 *
 * A balance is never abbreviated: 12,005 must not render as 12.0K anywhere a
 * person reads it, because the server acts on 12,005 and the display must not
 * suggest otherwise. Counts that are decoration (views, members) keep the
 * compact formatter in lib/utils.
 *
 * One numeral system for the whole app: Western digits in both languages,
 * with the same thousands separator and the same decimal point. Arabic words
 * and Arabic direction, Latin numerals: "12,005" and "120.05 ج.م", never
 * Arabic-Indic digits.
 */
export type MoneyLang = 'ar' | 'en';

const LOCALE: Record<MoneyLang, string> = { ar: 'ar-EG-u-nu-latn', en: 'en-US' };

/** Points, exact, in the reader's numeral system. */
export function points(value: number, lang: MoneyLang): string {
  const n = Number.isFinite(value) ? Math.trunc(value) : 0;
  return new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 0 }).format(n);
}

function amount(value: number, lang: MoneyLang): string {
  const n = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat(LOCALE[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

function withCurrency(formatted: string, lang: MoneyLang): string {
  return lang === 'ar' ? `${formatted} ج.م` : `EGP ${formatted}`;
}

/** Money held in piastres, written with the currency of the language. */
export function egp(cents: number, lang: MoneyLang): string {
  return withCurrency(amount(cents / 100, lang), lang);
}

/** Money already expressed in pounds, e.g. the value of a points balance. */
export function egpValue(value: number, lang: MoneyLang): string {
  return withCurrency(amount(value, lang), lang);
}
