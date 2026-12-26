import type { Lang } from '@/lib/i18n';

/**
 * Member copy for ledger reasons.
 *
 * The Prisma enums are a database detail. A member reads a sentence, and an
 * unmapped reason falls back to a plain line rather than the raw key.
 */
const EARNED: Record<string, { ar: string; en: string }> = {
  TASK_REWARD: { ar: 'مكافأة مهمة', en: 'Task reward' },
  VIDEO_WATCHED: { ar: 'فيديو شاهدته', en: 'Video watched' },
  SIGNUP_BONUS: { ar: 'مكافأة الترحيب', en: 'Welcome bonus' },
  DAILY_LOGIN: { ar: 'مكافأة الدخول اليومي', en: 'Daily login bonus' },
  VIDEO_PUBLISHED: { ar: 'فيديو نشرته', en: 'Video published' },
  VIDEO_LIKE_RECEIVED: { ar: 'إعجاب على فيديو', en: 'Like on your video' },
  COMMENT_RECEIVED: { ar: 'تعليق على محتواك', en: 'Comment on your post' },
  GAME_COMPLETED: { ar: 'جولة في لعبة', en: 'Game round' },
  GAME_ACHIEVEMENT: { ar: 'إنجاز في لعبة', en: 'Game achievement' },
  DAILY_CHALLENGE: { ar: 'تحدي اليوم', en: 'Daily challenge' },
  REFERRAL: { ar: 'دعوة صديق', en: 'Referral' },
  REFERRAL_JOIN: { ar: 'هدية انضمام بدعوة', en: 'Joining gift' },
  ADMIN_ADJUSTMENT: { ar: 'تعديل من الإدارة', en: 'Adjustment by the team' },
  REDEMPTION: { ar: 'استبدال', en: 'Redemption' },
  CASINO_BET: { ar: 'رهان', en: 'Bet' },
  CASINO_WIN: { ar: 'فوز', en: 'Win' },
  CASINO_REFUND: { ar: 'استرداد رهان', en: 'Bet refund' },
  DAILY_BONUS: { ar: 'مكافأة اليوم', en: 'Daily bonus' },
  AD_REWARDED: { ar: 'مكافأة إعلان', en: 'Ad reward' },
  POLL_REWARD: { ar: 'مكافأة تصويت', en: 'Poll reward' },
  STORE_PURCHASE: { ar: 'شراء من المتجر', en: 'Store purchase' },
  STORE_REFUND: { ar: 'استرداد من المتجر', en: 'Store refund' },
  TOPUP_CONFIRMED: { ar: 'شحن رصيد', en: 'Top up' },
  BOOST_PURCHASE: { ar: 'ترويج', en: 'Boost' },
  EXTERNAL_PROMOTION_PURCHASE: { ar: 'طلب من عروض الشركاء', en: 'Partner offer order' },
  EXTERNAL_PROMOTION_REFUND: { ar: 'استرداد طلب', en: 'Order refund' }
};

const PLAY: Record<string, { ar: string; en: string }> = {
  BET: { ar: 'رهان في لعبة', en: 'Bet in a game' },
  WIN: { ar: 'مكسب من لعبة', en: 'Win in a game' },
  REFUND: { ar: 'استرداد رهان', en: 'Bet refund' },
  DAILY_BONUS: { ar: 'مكافأة اليوم', en: 'Daily bonus' },
  START_GRANT: { ar: 'نقاط البداية', en: 'Starting play points' },
  REFILL: { ar: 'تعبئة مجانية', en: 'Free refill' },
  ADMIN_GRANT: { ar: 'من الإدارة', en: 'From the team' }
};

export function reasonLabel(reason: string, lang: Lang): string {
  const hit = EARNED[reason];
  if (hit) return lang === 'ar' ? hit.ar : hit.en;
  return lang === 'ar' ? 'حركة على نقاطك' : 'A change to your points';
}

export function playReasonLabel(reason: string, lang: Lang): string {
  const hit = PLAY[reason];
  if (hit) return lang === 'ar' ? hit.ar : hit.en;
  return lang === 'ar' ? 'حركة على نقاطك الترفيهية' : 'A change to your play points';
}
