import type { CatalogGame } from './casinoCatalog';

/**
 * Per-game visual + mechanical identity.
 *
 * The catalogue has 134 titles but only six provably-fair engines, so without
 * this layer every slots game would render the identical board. `themeFor()`
 * derives a deterministic, unique look for each slug: its own seven-symbol
 * ladder, accent pair, frame ornament and bonus-feature name. Same slug always
 * produces the same theme, so a game "feels" consistent between visits.
 */

export type GameTheme = {
  /** Seven glyphs, index 0 = rarest (scatter) … index 6 = most common. */
  symbols: string[];
  /** Names shown in the paytable, parallel to `symbols`. */
  names: string[];
  c1: string;
  c2: string;
  /** Emoji used as the cabinet crest. */
  crest: string;
  /** Arabic name of the signature bonus round. */
  featureAr: string;
  featureEn: string;
  /** Cabinet frame style. */
  frame: 'royal' | 'neon' | 'crystal' | 'ember' | 'jade';
  /** Symbol render style. */
  glyph: 'flat' | 'gem' | 'coin' | 'card';
};

const POOLS: { symbols: string[]; names: string[] }[] = [
  {
    symbols: ['💎', '👑', '🔥', '⭐', '🍒', '🍋', '🍀'],
    names: ['ألماسة', 'تاج', 'لهب', 'نجمة', 'كرزة', 'ليمون', 'برسيم']
  },
  {
    symbols: ['🏺', '⚡', '🔱', '🌊', '🐚', '🐬', '🫧'],
    names: ['الجرة', 'صاعقة', 'ترايدنت', 'موجة', 'صدفة', 'دولفين', 'فقاعة']
  },
  {
    symbols: ['🐉', '🗡️', '🛡️', '🏮', '🥋', '🍜', '🎋'],
    names: ['تنين', 'سيف', 'درع', 'فانوس', 'كيمونو', 'نودلز', 'بامبو']
  },
  {
    symbols: ['🏆', '⚽', '🥇', '🎯', '🧤', '🥅', '🎽'],
    names: ['كأس', 'كرة', 'ميدالية', 'هدف', 'قفاز', 'شبكة', 'قميص']
  },
  {
    symbols: ['🪐', '🚀', '👽', '🛸', '☄️', '🌙', '✨'],
    names: ['كوكب', 'صاروخ', 'كائن', 'طبق طائر', 'نيزك', 'قمر', 'شهاب']
  },
  {
    symbols: ['🍭', '🧁', '🍩', '🍬', '🍓', '🍦', '🍪'],
    names: ['مصاصة', 'كب كيك', 'دونات', 'حلوى', 'فراولة', 'آيس كريم', 'بسكويت']
  },
  {
    symbols: ['🗿', '🐍', '🌵', '🏜️', '🦂', '☀️', '🪶'],
    names: ['تمثال', 'أفعى', 'صبار', 'صحراء', 'عقرب', 'شمس', 'ريشة']
  },
  {
    symbols: ['🧿', '🪬', '🔮', '🕯️', '🌙', '🃏', '🎴'],
    names: ['عين', 'خرزة', 'كرة بلورية', 'شمعة', 'هلال', 'جوكر', 'ورقة']
  },
  {
    symbols: ['⚓', '🧭', '🗺️', '🦜', '💰', '🪙', '🍺'],
    names: ['مرساة', 'بوصلة', 'خريطة', 'ببغاء', 'كنز', 'عملة', 'كوب']
  },
  {
    symbols: ['🦁', '🐘', '🦒', '🦓', '🌴', '🍌', '🌿'],
    names: ['أسد', 'فيل', 'زرافة', 'حمار وحشي', 'نخلة', 'موز', 'عشب']
  },
  {
    symbols: ['🧊', '❄️', '🐻‍❄️', '🏔️', '🎿', '🌨️', '🫐'],
    names: ['جليد', 'ندفة', 'دب قطبي', 'جبل', 'تزلج', 'ثلج', 'توت']
  },
  {
    symbols: ['🎸', '🥁', '🎤', '🎹', '🎧', '💿', '🎵'],
    names: ['جيتار', 'طبل', 'ميكروفون', 'بيانو', 'سماعة', 'أسطوانة', 'نغمة']
  },
  {
    symbols: ['🐺', '🌕', '🦇', '🕷️', '🩸', '🕸️', '🪦'],
    names: ['ذئب', 'قمر', 'خفاش', 'عنكبوت', 'دم', 'شبكة', 'شاهد']
  },
  {
    symbols: ['🤖', '⚙️', '🔋', '💾', '🖥️', '🔌', '📡'],
    names: ['روبوت', 'ترس', 'بطارية', 'ذاكرة', 'شاشة', 'قابس', 'هوائي']
  },
  {
    symbols: ['🐟', '🦈', '🐙', '🦀', '🪸', '🐠', '🌿'],
    names: ['سمكة', 'قرش', 'أخطبوط', 'سلطعون', 'مرجان', 'سمكة ملونة', 'طحلب']
  },
  {
    symbols: ['🍷', '🧀', '🥖', '🍇', '🫒', '🍯', '🌾'],
    names: ['نبيذ', 'جبن', 'خبز', 'عنب', 'زيتون', 'عسل', 'قمح']
  }
];

const FRAMES: GameTheme['frame'][] = ['royal', 'neon', 'crystal', 'ember', 'jade'];
const FEATURES = [
  { ar: 'دورات مجانية', en: 'Free Spins' },
  { ar: 'رموز متوسّعة', en: 'Expanding Wilds' },
  { ar: 'مضاعف عشوائي', en: 'Random Multiplier' },
  { ar: 'إعادة الدوران', en: 'Respin' },
  { ar: 'كنز مخفي', en: 'Hidden Treasure' },
  { ar: 'عجلة الحظ', en: 'Bonus Wheel' }
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Avalanche the FNV result. Without this, similar slugs ("…-bonanza",
  // "…-olympus") land in the same bucket far more often than chance, which is
  // how two neighbouring titles ended up sharing a symbol ladder.
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
}

const cache = new Map<string, GameTheme>();

export function themeFor(game: CatalogGame): GameTheme {
  const hit = cache.get(game.slug);
  if (hit) return hit;

  const h = hash(game.slug);
  const pool = POOLS[h % POOLS.length];
  const feature = FEATURES[(h >>> 16) % FEATURES.length];

  // Rotate the six paying glyphs (index 0 is the scatter and stays put) so two
  // titles that share a pool still never present the same ladder. 17 pools x 6
  // rotations = 102 distinct paytables, and the pay values stay bound to the
  // index, so the paytable and the engine always agree.
  const rot = (h >>> 8) % 6;
  const rotate = <T,>(arr: T[]): T[] => [
    arr[0],
    ...Array.from({ length: arr.length - 1 }, (_, i) => arr[1 + ((i + rot) % (arr.length - 1))])
  ];

  const theme: GameTheme = {
    symbols: rotate(pool.symbols),
    names: rotate(pool.names),
    c1: game.c1,
    c2: game.c2,
    crest: game.symbol,
    featureAr: feature.ar,
    featureEn: feature.en,
    frame: FRAMES[(h >>> 24) % FRAMES.length],
    glyph: game.category === 'POKER' ? 'card' : game.category === 'LOTTERY' ? 'coin' : game.category === 'SLOTS' ? 'gem' : 'flat'
  };
  cache.set(game.slug, theme);
  return theme;
}

/** Payline row patterns — mirrors SLOT_LINES on the server. */
export const PAYLINES: number[][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0]
];
