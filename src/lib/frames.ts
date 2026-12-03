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
  | { kind: 'staff' };

export type FrameDef = {
  code: string;
  nameAr: string;
  nameEn: string;
  /** Tailwind gradient stops for the ring. */
  ring: string;
  unlock: FrameUnlock;
  unlockHintAr: string;
};

export const FRAMES: FrameDef[] = [
  {
    code: 'bronze',
    nameAr: 'إطار برونزي',
    nameEn: 'Bronze frame',
    ring: 'from-amber-700 via-amber-500 to-amber-800',
    unlock: { kind: 'achievement', code: 'first_game' },
    unlockHintAr: 'افتح إنجاز «أول خطوة»'
  },
  {
    code: 'silver',
    nameAr: 'إطار فضي',
    nameEn: 'Silver frame',
    ring: 'from-slate-300 via-white to-slate-500',
    unlock: { kind: 'vipLevel', level: 1 },
    unlockHintAr: 'اوصل لمستوى VIP 1'
  },
  {
    code: 'gold',
    nameAr: 'إطار ذهبي',
    nameEn: 'Gold frame',
    ring: 'from-gold-400 via-gold-200 to-gold-600',
    unlock: { kind: 'achievement', code: 'high_score' },
    unlockHintAr: 'افتح إنجاز «نخبة اللاعبين»'
  },
  {
    code: 'diamond',
    nameAr: 'إطار ماسي',
    nameEn: 'Diamond frame',
    ring: 'from-cyan-300 via-sky-400 to-indigo-500',
    unlock: { kind: 'vipLevel', level: 4 },
    unlockHintAr: 'اوصل لمستوى VIP 4'
  },
  {
    code: 'crown',
    nameAr: 'إطار التاج',
    nameEn: 'Crown frame',
    ring: 'from-gold-300 via-amber-400 to-yellow-600',
    unlock: { kind: 'staff' },
    unlockHintAr: 'خاص بفريق الإدارة'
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
  achievementCodes: ReadonlySet<string>
): string[] {
  const vipLevel = vipProgress(user.pointsBalance).level;
  const staff = Boolean(user.isRoot) || STAFF_ROLES.has((user.role || '').toUpperCase());
  return FRAMES.filter((f) => {
    if (f.unlock.kind === 'achievement') return achievementCodes.has(f.unlock.code);
    if (f.unlock.kind === 'vipLevel') return vipLevel >= f.unlock.level;
    return staff;
  }).map((f) => f.code);
}
