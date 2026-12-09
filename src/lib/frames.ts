/**
 * Avatar frames — cosmetic rings a user can equip once unlocked.
 *
 * The catalog lives in code (no DB table): frames are never sold, never
 * bought, and carry no points value. Unlock rules reference achievements
 * (see src/lib/achievements.ts), the VIP ladder (lib/levels.ts) or staff
 * status. The equipped frame code is stored on User.equippedFrame.
 */

import { vipProgress } from './levels';

export type FrameUnlock =
  | { kind: 'achievement'; code: string }
  | { kind: 'vipLevel'; level: number }
  | { kind: 'staff' }
  /** Bought with points in the store (see src/lib/store-points.ts). */
  | { kind: 'purchase' };

export type FrameDef = {
  code: string;
  nameAr: string;
  nameEn: string;
  /** Tailwind gradient stops for the ring. */
  ring: string;
  unlock: FrameUnlock;
  unlockHintAr: string;
  /** Same hint in English. */
  unlockHintEn: string;
};

export const FRAMES: FrameDef[] = [
  {
    code: 'bronze',
    nameAr: 'إطار برونزي',
    nameEn: 'Bronze frame',
    ring: 'from-amber-700 via-amber-500 to-amber-800',
    unlock: { kind: 'achievement', code: 'first_game' },
    unlockHintAr: 'افتح إنجاز «أول خطوة»',
    unlockHintEn: 'Unlock the "First step" achievement'
  },
  {
    code: 'silver',
    nameAr: 'إطار فضي',
    nameEn: 'Silver frame',
    ring: 'from-slate-300 via-white to-slate-500',
    unlock: { kind: 'vipLevel', level: 1 },
    unlockHintAr: 'اوصل لمستوى VIP 1',
    unlockHintEn: 'Reach VIP level 1'
  },
  {
    code: 'gold',
    nameAr: 'إطار ذهبي',
    nameEn: 'Gold frame',
    ring: 'from-gold-400 via-gold-200 to-gold-600',
    unlock: { kind: 'achievement', code: 'high_score' },
    unlockHintAr: 'افتح إنجاز «نخبة اللاعبين»',
    unlockHintEn: 'Unlock the "Players elite" achievement'
  },
  {
    code: 'diamond',
    nameAr: 'إطار ماسي',
    nameEn: 'Diamond frame',
    ring: 'from-cyan-300 via-sky-400 to-indigo-500',
    unlock: { kind: 'vipLevel', level: 4 },
    unlockHintAr: 'اوصل لمستوى VIP 4',
    unlockHintEn: 'Unlock this frame'
  },
  {
    code: 'crown',
    nameAr: 'إطار التاج',
    nameEn: 'Crown frame',
    ring: 'from-gold-300 via-amber-400 to-yellow-600',
    unlock: { kind: 'staff' },
    unlockHintAr: 'خاص بفريق الإدارة',
    unlockHintEn: 'Unlock this frame'
  },
  {
    code: 'obsidian',
    nameAr: 'إطار أوبسيديان',
    nameEn: 'Obsidian frame',
    ring: 'from-zinc-800 via-amber-500 to-zinc-900',
    unlock: { kind: 'purchase' },
    unlockHintAr: 'متاح في متجر النقاط',
    unlockHintEn: 'Unlock this frame'
  },
  {
    code: 'aurora',
    nameAr: 'إطار أورورا',
    nameEn: 'Aurora frame',
    ring: 'from-fuchsia-500 via-violet-500 to-emerald-400',
    unlock: { kind: 'purchase' },
    unlockHintAr: 'متاح في متجر النقاط',
    unlockHintEn: 'Unlock this frame'
  },
  {
    code: 'steel',
    nameAr: 'إطار الفولاذ',
    nameEn: 'Steel frame',
    ring: 'from-zinc-400 via-zinc-600 to-zinc-800',
    unlock: { kind: 'purchase' },
    unlockHintAr: 'متاح في متجر النقاط',
    unlockHintEn: 'Unlock this frame'
  },
  {
    code: 'emerald',
    nameAr: 'إطار الزمرد',
    nameEn: 'Emerald frame',
    ring: 'from-emerald-300 via-emerald-600 to-emerald-900',
    unlock: { kind: 'purchase' },
    unlockHintAr: 'متاح في متجر النقاط',
    unlockHintEn: 'Unlock this frame'
  },
  {
    code: 'inferno',
    nameAr: 'إطار الجحيم',
    nameEn: 'Inferno frame',
    ring: 'from-red-600 via-orange-500 to-red-900',
    unlock: { kind: 'purchase' },
    unlockHintAr: 'متاح في متجر النقاط',
    unlockHintEn: 'Unlock this frame'
  },
  {
    code: 'relic',
    nameAr: 'إطار الأثر',
    nameEn: 'Relic frame',
    ring: 'from-amber-200 via-orange-500 to-rose-700',
    unlock: { kind: 'purchase' },
    unlockHintAr: 'إصدار محدود في متجر النقاط',
    unlockHintEn: 'Unlock this frame'
  },
  {
    code: 'royal',
    nameAr: 'إطار رويال',
    nameEn: 'Royal frame',
    ring: 'from-amber-300 via-yellow-500 to-amber-700',
    unlock: { kind: 'purchase' },
    unlockHintAr: 'متاح في متجر النقاط لأعضاء برو',
    unlockHintEn: 'Unlock this frame'
  }
];

export function frameByCode(code: string | null | undefined): FrameDef | null {
  if (!code) return null;
  return FRAMES.find((f) => f.code === code) ?? null;
}

const STAFF_ROLES = new Set(['ADMIN', 'ROOT_ADMIN', 'MODERATOR', 'STAFF']);

/** Codes of every frame this user may equip right now. */
export function unlockedFrameCodes(
  user: { pointsBalance: number; role?: string | null; isRoot?: boolean | null },
  achievementCodes: ReadonlySet<string>,
  /** Frame codes bought with points; empty when the caller did not load them. */
  purchasedCodes: ReadonlySet<string> = new Set()
): string[] {
  const vipLevel = vipProgress(user.pointsBalance).level;
  const staff = Boolean(user.isRoot) || STAFF_ROLES.has((user.role || '').toUpperCase());
  return FRAMES.filter((f) => {
    if (f.unlock.kind === 'achievement') return achievementCodes.has(f.unlock.code);
    if (f.unlock.kind === 'vipLevel') return vipLevel >= f.unlock.level;
    if (f.unlock.kind === 'purchase') return purchasedCodes.has(f.code);
    return staff;
  }).map((f) => f.code);
}

/** Frames sold in the points store, in catalog order. */
export function purchasableFrameCodes(): string[] {
  return FRAMES.filter((f) => f.unlock.kind === 'purchase').map((f) => f.code);
}
