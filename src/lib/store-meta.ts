/**
 * Presentation metadata for the points store: category, rarity and artwork.
 * Pure display. Prices, ownership and purchase rules live in store-points.ts.
 */

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type StoreCategory = 'avatar' | 'frame' | 'badge' | 'banner' | 'chat' | 'entry' | 'name' | 'theme' | 'vip';

export const CATEGORIES: { id: StoreCategory; label: string }[] = [
  { id: 'avatar', label: 'صور' },
  { id: 'frame', label: 'إطارات' },
  { id: 'badge', label: 'شارات' },
  { id: 'banner', label: 'بنرات' },
  { id: 'chat', label: 'تأثيرات الشات' },
  { id: 'entry', label: 'تأثيرات الدخول' },
  { id: 'name', label: 'ألقاب الاسم' },
  { id: 'theme', label: 'ثيمات' },
  { id: 'vip', label: 'باقات' }
];

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'عادي',
  rare: 'نادر',
  epic: 'ملحمي',
  legendary: 'أسطوري'
};

export const RARITY_RANK: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };

const RARITY_BY_CODE: Record<string, Rarity> = {
  obsidian: 'common', steel: 'common', 'badge-starter': 'common', 'name-silver': 'common', emerald: 'common', 'avatar-neon': 'common', 'badge-lion': 'common', 'banner-dunes': 'common', 'entry-smoke': 'common', 'name-gold': 'common',
  aurora: 'rare', 'avatar-pharaoh': 'rare', 'avatar-falcon': 'rare', 'avatar-phantom': 'rare', 'badge-shield': 'rare', 'banner-nile': 'rare', 'chat-goldrain': 'rare', 'entry-lightning': 'rare', 'theme-midnight': 'rare', 'vip-pro-week': 'rare',
  royal: 'epic', inferno: 'epic', 'avatar-royal': 'epic', 'avatar-sultan': 'epic', 'badge-diamond': 'epic', 'banner-citadel': 'epic', 'chat-embers': 'epic', 'name-royal': 'epic', 'vip-elite-week': 'epic',
  relic: 'legendary', 'entry-goldburst': 'legendary', 'theme-desert': 'legendary', 'vip-elite-month': 'legendary'
};

export function rarityOf(code: string, pricePoints: number): Rarity {
  return (
    RARITY_BY_CODE[code] ??
    (pricePoints < 1500 ? 'common' : pricePoints < 3500 ? 'rare' : pricePoints < 7000 ? 'epic' : 'legendary')
  );
}

export function categoryOf(code: string, kind: string): StoreCategory {
  if (code.startsWith('avatar-') || kind === 'AVATAR') return 'avatar';
  if (code.startsWith('banner-')) return 'banner';
  if (code.startsWith('chat-')) return 'chat';
  if (code.startsWith('entry-')) return 'entry';
  if (code.startsWith('theme-')) return 'theme';
  if (code.startsWith('name-') || kind === 'TITLE') return 'name';
  if (kind === 'FRAME') return 'frame';
  if (kind === 'VIP' || code.startsWith('vip-')) return 'vip';
  return 'badge';
}

const HAS_ART = new Set([
  'steel', 'badge-starter', 'name-silver',
  'obsidian', 'aurora', 'royal', 'relic', 'emerald', 'inferno', 'avatar-pharaoh', 'avatar-neon', 'avatar-royal', 'avatar-falcon', 'avatar-sultan', 'avatar-phantom',
  'badge-lion', 'badge-shield', 'badge-diamond', 'banner-dunes', 'banner-nile', 'banner-citadel', 'chat-goldrain', 'chat-embers', 'entry-smoke', 'entry-lightning',
  'entry-goldburst', 'name-gold', 'name-royal', 'theme-midnight', 'theme-desert', 'vip-pro-week', 'vip-elite-week', 'vip-elite-month'
]);

/** Artwork path, or null when an item has none yet (the card shows a plain crest). */
export function artFor(code: string): string | null {
  return HAS_ART.has(code) ? `/store-art/${code}.webp` : null;
}

/** Items equipped straight from the store; everything else is kept in the collection. */
export function isEquippable(kind: string): boolean {
  return kind === 'FRAME' || kind === 'AVATAR';
}

/** Preferred hero, in order. The first one the member can still buy wins. */
export const HERO_ORDER = ['relic', 'entry-goldburst', 'theme-desert', 'vip-elite-month'];
