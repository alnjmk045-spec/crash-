import type { Lang } from '@/lib/i18n';

/**
 * Member copy for ledger reasons.
 *
 * A raw enum key must never reach a screen. Anything unmapped falls back to a
 * plain sentence rather than the key itself.
 */
const REASONS: Record<string, { ar: string; en: string }> = {
  SIGNUP_BONUS: { ar: 'مكافأة الترحيب', en: 'Welcome bonus' },
  DAILY_BONUS: { ar: 'مكافأة اليوم', en: 'Daily bonus' },
  CASINO_BET: { ar: 'رهان في الكازينو', en: 'Casino bet' },
  CASINO_WIN: { ar: 'فوز في الكازينو', en: 'Casino win' },
  ADMIN_GRANT: { ar: 'منحة من الإدارة', en: 'Grant from the team' },
  TOPUP_CONFIRMED: { ar: 'شحن رصيد', en: 'Top up' },
  ACHIEVEMENT: { ar: 'إنجاز', en: 'Achievement' },
  REFERRAL: { ar: 'دعوة صديق', en: 'Referral' },
  REWARD: { ar: 'مكافأة', en: 'Reward' }
};

export function reasonLabel(reason: string, lang: Lang): string {
  const hit = REASONS[reason];
  if (hit) return lang === 'ar' ? hit.ar : hit.en;
  return lang === 'ar' ? 'حركة على رصيدك' : 'A change to your balance';
}
