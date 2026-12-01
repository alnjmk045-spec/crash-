/**
 * Country registry for FORTRESS.
 *
 * One source of truth for:
 *  - the signup / settings country picker (with flags),
 *  - flag rendering anywhere an account is shown,
 *  - comparing a self-declared country with the country the connection
 *    actually comes from (see `src/lib/geo.ts`).
 *
 * Flags are not stored: they are derived from the ISO 3166-1 alpha-2 code with
 * the regional-indicator algorithm, so the data set stays tiny and there is no
 * image to load or break.
 */

export type Country = {
  /** ISO 3166-1 alpha-2, uppercase. */
  code: string;
  nameEn: string;
  nameAr: string;
};

/** [code, English, Arabic] — grouped by region. */
const RAW: Array<[string, string, string]> = [
  // Arab world
  ['SA', 'Saudi Arabia', 'السعودية'],
  ['AE', 'United Arab Emirates', 'الإمارات'],
  ['KW', 'Kuwait', 'الكويت'],
  ['QA', 'Qatar', 'قطر'],
  ['BH', 'Bahrain', 'البحرين'],
  ['OM', 'Oman', 'عُمان'],
  ['YE', 'Yemen', 'اليمن'],
  ['IQ', 'Iraq', 'العراق'],
  ['JO', 'Jordan', 'الأردن'],
  ['LB', 'Lebanon', 'لبنان'],
  ['SY', 'Syria', 'سوريا'],
  ['PS', 'Palestine', 'فلسطين'],
  ['EG', 'Egypt', 'مصر'],
  ['SD', 'Sudan', 'السودان'],
  ['LY', 'Libya', 'ليبيا'],
  ['TN', 'Tunisia', 'تونس'],
  ['DZ', 'Algeria', 'الجزائر'],
  ['MA', 'Morocco', 'المغرب'],
  ['MR', 'Mauritania', 'موريتانيا'],
  ['SO', 'Somalia', 'الصومال'],
  ['DJ', 'Djibouti', 'جيبوتي'],
  ['KM', 'Comoros', 'جزر القمر'],
  // Middle East & neighbours
  ['TR', 'Turkey', 'تركيا'],
  ['IR', 'Iran', 'إيران'],
  ['IL', 'Israel', 'إسرائيل'],
  ['AZ', 'Azerbaijan', 'أذربيجان'],
  ['GE', 'Georgia', 'جورجيا'],
  ['AM', 'Armenia', 'أرمينيا'],
  // Europe
  ['GB', 'United Kingdom', 'المملكة المتحدة'],
  ['IE', 'Ireland', 'أيرلندا'],
  ['FR', 'France', 'فرنسا'],
  ['DE', 'Germany', 'ألمانيا'],
  ['ES', 'Spain', 'إسبانيا'],
  ['PT', 'Portugal', 'البرتغال'],
  ['IT', 'Italy', 'إيطاليا'],
  ['NL', 'Netherlands', 'هولندا'],
  ['BE', 'Belgium', 'بلجيكا'],
  ['LU', 'Luxembourg', 'لوكسمبورغ'],
  ['CH', 'Switzerland', 'سويسرا'],
  ['AT', 'Austria', 'النمسا'],
  ['SE', 'Sweden', 'السويد'],
  ['NO', 'Norway', 'النرويج'],
  ['DK', 'Denmark', 'الدنمارك'],
  ['FI', 'Finland', 'فنلندا'],
  ['IS', 'Iceland', 'آيسلندا'],
  ['PL', 'Poland', 'بولندا'],
  ['CZ', 'Czechia', 'التشيك'],
  ['SK', 'Slovakia', 'سلوفاكيا'],
  ['HU', 'Hungary', 'المجر'],
  ['RO', 'Romania', 'رومانيا'],
  ['BG', 'Bulgaria', 'بلغاريا'],
  ['GR', 'Greece', 'اليونان'],
  ['HR', 'Croatia', 'كرواتيا'],
  ['RS', 'Serbia', 'صربيا'],
  ['SI', 'Slovenia', 'سلوفينيا'],
  ['BA', 'Bosnia and Herzegovina', 'البوسنة والهرسك'],
  ['AL', 'Albania', 'ألبانيا'],
  ['MK', 'North Macedonia', 'مقدونيا الشمالية'],
  ['UA', 'Ukraine', 'أوكرانيا'],
  ['RU', 'Russia', 'روسيا'],
  ['BY', 'Belarus', 'بيلاروسيا'],
  ['LT', 'Lithuania', 'ليتوانيا'],
  ['LV', 'Latvia', 'لاتفيا'],
  ['EE', 'Estonia', 'إستونيا'],
  ['MD', 'Moldova', 'مولدوفا'],
  ['CY', 'Cyprus', 'قبرص'],
  ['MT', 'Malta', 'مالطا'],
  // Americas
  ['US', 'United States', 'الولايات المتحدة'],
  ['CA', 'Canada', 'كندا'],
  ['MX', 'Mexico', 'المكسيك'],
  ['BR', 'Brazil', 'البرازيل'],
  ['AR', 'Argentina', 'الأرجنتين'],
  ['CL', 'Chile', 'تشيلي'],
  ['CO', 'Colombia', 'كولومبيا'],
  ['PE', 'Peru', 'بيرو'],
  ['VE', 'Venezuela', 'فنزويلا'],
  ['EC', 'Ecuador', 'الإكوادور'],
  ['UY', 'Uruguay', 'أوروغواي'],
  ['PY', 'Paraguay', 'باراغواي'],
  ['BO', 'Bolivia', 'بوليفيا'],
  ['CU', 'Cuba', 'كوبا'],
  ['DO', 'Dominican Republic', 'الدومينيكان'],
  ['GT', 'Guatemala', 'غواتيمالا'],
  ['CR', 'Costa Rica', 'كوستاريكا'],
  ['PA', 'Panama', 'بنما'],
  ['JM', 'Jamaica', 'جامايكا'],
  ['TT', 'Trinidad and Tobago', 'ترينيداد وتوباغو'],
  // Asia & Oceania
  ['IN', 'India', 'الهند'],
  ['PK', 'Pakistan', 'باكستان'],
  ['BD', 'Bangladesh', 'بنغلاديش'],
  ['LK', 'Sri Lanka', 'سريلانكا'],
  ['NP', 'Nepal', 'نيبال'],
  ['AF', 'Afghanistan', 'أفغانستان'],
  ['CN', 'China', 'الصين'],
  ['JP', 'Japan', 'اليابان'],
  ['KR', 'South Korea', 'كوريا الجنوبية'],
  ['TW', 'Taiwan', 'تايوان'],
  ['HK', 'Hong Kong', 'هونغ كونغ'],
  ['SG', 'Singapore', 'سنغافورة'],
  ['MY', 'Malaysia', 'ماليزيا'],
  ['ID', 'Indonesia', 'إندونيسيا'],
  ['PH', 'Philippines', 'الفلبين'],
  ['TH', 'Thailand', 'تايلاند'],
  ['VN', 'Vietnam', 'فيتنام'],
  ['KH', 'Cambodia', 'كمبوديا'],
  ['MM', 'Myanmar', 'ميانمار'],
  ['KZ', 'Kazakhstan', 'كازاخستان'],
  ['UZ', 'Uzbekistan', 'أوزبكستان'],
  ['AU', 'Australia', 'أستراليا'],
  ['NZ', 'New Zealand', 'نيوزيلندا'],
  // Africa (non-Arab)
  ['ZA', 'South Africa', 'جنوب أفريقيا'],
  ['NG', 'Nigeria', 'نيجيريا'],
  ['KE', 'Kenya', 'كينيا'],
  ['ET', 'Ethiopia', 'إثيوبيا'],
  ['GH', 'Ghana', 'غانا'],
  ['TZ', 'Tanzania', 'تنزانيا'],
  ['UG', 'Uganda', 'أوغندا'],
  ['SN', 'Senegal', 'السنغال'],
  ['CI', "Côte d'Ivoire", 'ساحل العاج'],
  ['CM', 'Cameroon', 'الكاميرون'],
  ['ZW', 'Zimbabwe', 'زيمبابوي'],
  ['ZM', 'Zambia', 'زامبيا'],
  ['AO', 'Angola', 'أنغولا'],
  ['MZ', 'Mozambique', 'موزمبيق'],
  ['BW', 'Botswana', 'بوتسوانا'],
  ['NA', 'Namibia', 'ناميبيا'],
  ['RW', 'Rwanda', 'رواندا'],
  ['CD', 'DR Congo', 'الكونغو الديمقراطية'],
  ['MG', 'Madagascar', 'مدغشقر'],
  ['MU', 'Mauritius', 'موريشيوس'],
  ['SC', 'Seychelles', 'سيشل']
];

export const COUNTRIES: Country[] = RAW.map(([code, nameEn, nameAr]) => ({ code, nameEn, nameAr }));

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));

/** Normalises user input to a known ISO code, or null. */
export function normalizeCountry(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const code = input.trim().toUpperCase();
  return BY_CODE.has(code) ? code : null;
}

export function isCountryCode(input: unknown): boolean {
  return normalizeCountry(input) !== null;
}

export function getCountry(code: string | null | undefined): Country | null {
  if (!code) return null;
  return BY_CODE.get(code.trim().toUpperCase()) ?? null;
}

/**
 * Turns an ISO code into its flag emoji using regional indicator symbols.
 * Unknown / malformed codes return the globe so the UI never renders "undefined".
 */
export function flagOf(code: string | null | undefined): string {
  const c = (code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return '🌐';
  return String.fromCodePoint(...[...c].map((ch) => 0x1f1e6 + (ch.charCodeAt(0) - 65)));
}

/** Human label for a code, falling back to the raw code then a neutral dash. */
export function countryName(code: string | null | undefined, lang: 'ar' | 'en' = 'ar'): string {
  const c = getCountry(code);
  if (c) return lang === 'ar' ? c.nameAr : c.nameEn;
  const raw = (code || '').trim().toUpperCase();
  return raw || '—';
}

/** "🇸🇦 السعودية" — the shape used across account and admin surfaces. */
export function countryLabel(code: string | null | undefined, lang: 'ar' | 'en' = 'ar'): string {
  if (!code) return '—';
  return `${flagOf(code)} ${countryName(code, lang)}`;
}

/**
 * Compares a self-declared country with an IP-derived one.
 * Returns true only when both are known and different — an unknown detected
 * country is never treated as a mismatch, because that would be a false alarm.
 */
export function isCountryMismatch(declared?: string | null, detected?: string | null): boolean {
  const a = normalizeCountry(declared);
  const b = normalizeCountry(detected);
  return Boolean(a && b && a !== b);
}
