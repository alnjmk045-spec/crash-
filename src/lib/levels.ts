/**
 * FORTRESS VIP ladder.
 *
 * Six levels only, and the last one is VIP 6 — exactly as specified:
 * you climb by collecting points, each level has a hard threshold, and every
 * level unlocks real, visible perks.
 *
 * Thresholds: 1,000 → 3,000 → 6,000 → 10,000 → 15,000 → 21,000
 * (increments grow by 1,000 each step, so the ladder never feels flat).
 */

export type VipLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type VipPerk = {
  /** Short label shown on cards (Arabic, the source). */
  label: string;
  /** One-line explanation (Arabic, the source). */
  detail: string;
  /** English label, same fact. */
  labelEn: string;
  /** English explanation, same fact. */
  detailEn: string;
};

export type VipTier = {
  level: VipLevel;
  /** Points needed in total to reach this level. */
  threshold: number;
  /** Arabic name, e.g. "VIP 1 — البرونزي". */
  name: string;
  /** English name for the bilingual UI. */
  nameEn: string;
  /** Tailwind-friendly accent colour (hex). */
  color: string;
  /** Emoji badge. */
  icon: string;
  /** Points multiplier applied to every award at this level. */
  multiplier: number;
  /** Perks unlocked at this level (cumulative). */
  perks: VipPerk[];
};

export const VIP_TIERS: VipTier[] = [
  {
    level: 1,
    threshold: 1000,
    name: 'VIP 1 — البرونزي',
    nameEn: 'VIP 1 — Bronze',
    color: '#c98a4b',
    icon: '🥉',
    multiplier: 1.1,
    perks: [
      { label: 'بدون إعلانات', detail: 'تصفح المنصة بالكامل من غير أي إعلان.', labelEn: 'No ads', detailEn: 'Browse the whole platform without a single ad.' },
      { label: 'شارة VIP', detail: 'شارة برونزية جنب اسمك في كل مكان.', labelEn: 'VIP badge', detailEn: 'A bronze badge next to your name everywhere.' },
      { label: 'مضاعف نقاط ×1.1', detail: 'كل نقطة تكسبها بتزيد 10%.', labelEn: 'Points multiplier ×1.1', detailEn: 'Every point you earn is 10% higher.' }
    ]
  },
  {
    level: 2,
    threshold: 3000,
    name: 'VIP 2 — الفضي',
    nameEn: 'VIP 2 — Silver',
    color: '#b8c4d0',
    icon: '🥈',
    multiplier: 1.25,
    perks: [
      { label: 'تحليلات أساسية', detail: 'مشاهدات، تفاعل، وأفضل أوقات النشر.', labelEn: 'Basic analytics', detailEn: 'Views, engagement, and the best times to post.' },
      { label: 'مضاعف نقاط ×1.25', detail: 'زيادة 25% على كل نقاط.', labelEn: 'Points multiplier ×1.25', detailEn: '25% more on every point.' },
      { label: 'أولوية في الطابور', detail: 'فيديوهاتك بتترفع أسرع.', labelEn: 'Priority queue', detailEn: 'Your videos upload faster.' }
    ]
  },
  {
    level: 3,
    threshold: 6000,
    name: 'VIP 3 — الذهبي',
    nameEn: 'VIP 3 — Gold',
    color: '#d4af37',
    icon: '🥇',
    multiplier: 1.4,
    perks: [
      { label: 'تحليلات متقدمة', detail: 'مصادر المشاهدة ونسب الاستمرار.', labelEn: 'Advanced analytics', detailEn: 'Where views come from and how long they last.' },
      { label: 'مضاعف نقاط ×1.4', detail: 'زيادة 40% على كل نقاط.', labelEn: 'Points multiplier ×1.4', detailEn: '40% more on every point.' },
      { label: 'ظهور في الاقتراحات', detail: 'فيديوهاتك تظهر لمتابعين جدد.', labelEn: 'Suggested to new viewers', detailEn: 'Your videos reach people who do not follow you yet.' }
    ]
  },
  {
    level: 4,
    threshold: 10000,
    name: 'VIP 4 — البلاتيني',
    nameEn: 'VIP 4 — Platinum',
    color: '#7fd1e0',
    icon: '💎',
    multiplier: 1.6,
    perks: [
      { label: 'دعم بأولوية', detail: 'تذاكرك بتترد عليها قبل غيرك.', labelEn: 'Priority support', detailEn: 'Your tickets are answered before the queue.' },
      { label: 'مضاعف نقاط ×1.6', detail: 'زيادة 60% على كل نقاط.', labelEn: 'Points multiplier ×1.6', detailEn: '60% more on every point.' },
      { label: 'إطار حساب مميز', detail: 'إطار خاص حوالين صورتك.', labelEn: 'Exclusive profile frame', detailEn: 'A frame of its own around your picture.' }
    ]
  },
  {
    level: 5,
    threshold: 15000,
    name: 'VIP 5 — الماسي',
    nameEn: 'VIP 5 — Diamond',
    color: '#a78bfa',
    icon: '👑',
    multiplier: 1.8,
    perks: [
      { label: 'ترويج مجاني شهري', detail: 'بث ترويجي لحسابك مرة كل شهر.', labelEn: 'Free monthly promotion', detailEn: 'A promotional broadcast for your account once a month.' },
      { label: 'مضاعف نقاط ×1.8', detail: 'زيادة 80% على كل نقاط.', labelEn: 'Points multiplier ×1.8', detailEn: '80% more on every point.' },
      { label: 'أولوية في الطيار الآلي', detail: 'حسابك يظهر أول في البث.', labelEn: 'Priority on autopilot', detailEn: 'Your account is shown first in the stream.' }
    ]
  },
  {
    level: 6,
    threshold: 21000,
    name: 'VIP 6 — الأسطوري',
    nameEn: 'VIP 6 — Legendary',
    color: '#ff5c8a',
    icon: '🔥',
    multiplier: 2,
    perks: [
      { label: 'كل المزايا السابقة', detail: 'كل حاجة من VIP 1 لحد VIP 5.', labelEn: 'Every earlier perk', detailEn: 'Everything from VIP 1 through VIP 5.' },
      { label: 'مضاعف نقاط ×2', detail: 'ضعف النقاط على كل نشاط.', labelEn: 'Points multiplier ×2', detailEn: 'Double points on every activity.' },
      { label: 'شارة أسطورية', detail: 'أعلى شارة على المنصة — VIP 6.', labelEn: 'Legendary badge', detailEn: 'The highest badge on the platform — VIP 6.' },
      { label: 'ظهور دائم في الصدارة', detail: 'حسابك في قائمة الأفضل دايمًا.', labelEn: 'Always at the top', detailEn: 'Your account stays on the leaderboard.' }
    ]
  }
];

export const MAX_VIP_LEVEL: VipLevel = 6;

/** The level a user is at, given their total points. Below 1,000 = no VIP yet. */
export function vipLevelForPoints(points: number): VipLevel | 0 {
  if (!Number.isFinite(points) || points < VIP_TIERS[0].threshold) return 0;
  let level: VipLevel = 1;
  for (const tier of VIP_TIERS) {
    if (points >= tier.threshold) level = tier.level;
  }
  return level;
}

export function tierForLevel(level: VipLevel | 0): VipTier | null {
  if (level === 0) return null;
  return VIP_TIERS.find((t) => t.level === level) ?? null;
}

export type VipProgress = {
  /** 0 when the user has not reached VIP 1 yet. */
  level: VipLevel | 0;
  tier: VipTier | null;
  /** Points at the start of the current level. */
  currentFloor: number;
  /** Points needed to reach the next level (equals currentFloor at max). */
  nextThreshold: number;
  /** Points still missing for the next level (0 at max). */
  remaining: number;
  /** 0–100 progress inside the current level. */
  percent: number;
  /** True once the user is VIP 6 and cannot climb further. */
  isMax: boolean;
  /** Multiplier currently applied to awards. */
  multiplier: number;
  /** What comes next, or null at max. */
  nextTier: VipTier | null;
};

export function vipProgress(points: number): VipProgress {
  const safe = Math.max(0, Math.floor(points || 0));
  const level = vipLevelForPoints(safe);
  const tier = tierForLevel(level);

  if (level === 0) {
    const next = VIP_TIERS[0];
    return {
      level: 0,
      tier: null,
      currentFloor: 0,
      nextThreshold: next.threshold,
      remaining: Math.max(0, next.threshold - safe),
      percent: Math.min(100, Math.round((safe / next.threshold) * 100)),
      isMax: false,
      multiplier: 1,
      nextTier: next
    };
  }

  const current = tier as VipTier;
  if (level === MAX_VIP_LEVEL) {
    return {
      level,
      tier: current,
      currentFloor: current.threshold,
      nextThreshold: current.threshold,
      remaining: 0,
      percent: 100,
      isMax: true,
      multiplier: current.multiplier,
      nextTier: null
    };
  }

  const next = VIP_TIERS.find((t) => t.level === (level + 1) as VipLevel) as VipTier;
  const span = Math.max(1, next.threshold - current.threshold);
  const done = Math.min(span, safe - current.threshold);
  return {
    level,
    tier: current,
    currentFloor: current.threshold,
    nextThreshold: next.threshold,
    remaining: Math.max(0, next.threshold - safe),
    percent: Math.max(0, Math.min(100, Math.round((done / span) * 100))),
    isMax: false,
    multiplier: current.multiplier,
    nextTier: next
  };
}

/** Points multiplier for a balance — used when awarding points. */
export function multiplierForPoints(points: number): number {
  const tier = tierForLevel(vipLevelForPoints(points));
  return tier?.multiplier ?? 1;
}
