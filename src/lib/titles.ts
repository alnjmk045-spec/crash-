/**
 * Profile titles — a line under the member's name, bought in the points store.
 *
 * The catalogue lives in code so a title always renders without a database
 * round-trip, the same way frames do. The equipped code is stored on
 * User.equippedTitle; a code that no longer exists simply renders nothing.
 */

export type TitleDef = {
  code: string;
  nameAr: string;
  nameEn: string;
  /** Tailwind classes for the chip. Kept here so every screen draws it alike. */
  chip: string;
};

export const TITLES: TitleDef[] = [
  {
    code: 'veteran',
    nameAr: 'مخضرم',
    nameEn: 'Veteran',
    chip: 'border-gold-500/40 bg-gold-500/10 text-gold-200'
  },
  {
    code: 'night-owl',
    nameAr: 'سهران',
    nameEn: 'Night owl',
    chip: 'border-sapphire-400/40 bg-sapphire-400/10 text-sapphire-200'
  },
  {
    code: 'founder',
    nameAr: 'من الأوائل',
    nameEn: 'Early member',
    chip: 'border-jade-400/40 bg-jade-400/10 text-jade-200'
  }
];

export function titleByCode(code: string | null | undefined): TitleDef | null {
  if (!code) return null;
  return TITLES.find((t) => t.code === code) ?? null;
}
