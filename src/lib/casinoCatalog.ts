/**
 * FORTRESS CASINO — game catalogue.
 *
 * This is the presentation catalogue for the points casino. Every title is
 * mapped onto one of the six provably-fair engines that ship with the platform
 * (`SLOTS`, `ROULETTE`, `DICE`, `CRASH`, `PLINKO`, `BLACKJACK`), so each tile is
 * genuinely playable with points — no dead links.
 *
 * Provider names are the studios that publish these titles. Wiring a title to a
 * live real-money feed requires a signed agreement + the provider's integration
 * credentials; until then every game runs in FORTRESS Play (virtual points)
 * mode, which is exactly what the platform advertises.
 */

export type CasinoEngine = 'SLOTS' | 'ROULETTE' | 'DICE' | 'CRASH' | 'PLINKO' | 'BLACKJACK';

export type CasinoCategory =
  | 'SLOTS'
  | 'LIVE'
  | 'TABLE'
  | 'CRASH'
  | 'ARCADE'
  | 'POKER'
  | 'LOTTERY'
  | 'VIRTUAL';

export type CatalogGame = {
  slug: string;
  nameEn: string;
  nameAr: string;
  provider: string;
  category: CasinoCategory;
  engine: CasinoEngine;
  rtp: string;
  volatility: 'low' | 'medium' | 'high';
  symbol: string;
  c1: string;
  c2: string;
  badge?: 'new' | 'hot' | 'exclusive' | 'top';
  lines?: number;
};

export const CATEGORY_META: Record<CasinoCategory, { ar: string; en: string; icon: string }> = {
  SLOTS: { ar: 'ماكينات الحظ', en: 'Slots', icon: '🎰' },
  LIVE: { ar: 'لايف كازينو', en: 'Live Casino', icon: '🎥' },
  TABLE: { ar: 'طاولات', en: 'Table', icon: '♠️' },
  CRASH: { ar: 'كراش', en: 'Crash', icon: '🚀' },
  ARCADE: { ar: 'أركيد', en: 'Arcade', icon: '🕹️' },
  POKER: { ar: 'بوكر', en: 'Poker', icon: '🃏' },
  LOTTERY: { ar: 'يانصيب', en: 'Lottery', icon: '🎟️' },
  VIRTUAL: { ar: 'رياضات افتراضية', en: 'Virtual', icon: '🏁' }
};

export const PROVIDERS = [
  'Pragmatic Play',
  'NetEnt',
  "Play'n GO",
  'Evolution',
  'Microgaming',
  'Playtech',
  'Push Gaming',
  'Hacksaw Gaming',
  'Nolimit City',
  'Relax Gaming',
  'Red Tiger',
  'Yggdrasil',
  'Quickspin',
  'Thunderkick',
  'Betsoft',
  'Wazdan',
  'Booming Games',
  'Endorphina',
  'BGaming',
  '3 Oaks Gaming'
] as const;

type Row = [
  nameEn: string,
  nameAr: string,
  provider: string,
  category: CasinoCategory,
  engine: CasinoEngine,
  rtp: string,
  volatility: 'low' | 'medium' | 'high',
  symbol: string,
  c1: string,
  c2: string,
  badge?: 'new' | 'hot' | 'exclusive' | 'top',
  lines?: number
];

/** 112 titles with varied art direction so the lobby reads like a provider wall. */
const ROWS: Row[] = [
  // ── Pragmatic Play ────────────────────────────────────────────────────────
  ['Gates of Olympus', 'بوابات أوليمبوس', 'Pragmatic Play', 'SLOTS', 'SLOTS', '96.5%', 'high', '⚡', '#5b21b6', '#0ea5e9', 'top', 20],
  ['Sweet Bonanza', 'حلوى بونانزا', 'Pragmatic Play', 'SLOTS', 'SLOTS', '96.5%', 'high', '🍬', '#db2777', '#f59e0b', 'hot', 20],
  ['The Dog House', 'بيت الكلاب', 'Pragmatic Play', 'SLOTS', 'SLOTS', '96.5%', 'high', '🐶', '#b45309', '#ef4444', undefined, 20],
  ['Wolf Gold', 'ذئب الذهب', 'Pragmatic Play', 'SLOTS', 'SLOTS', '96.0%', 'medium', '🐺', '#1e3a8a', '#f59e0b', undefined, 25],
  ['Big Bass Bonanza', 'باس الصيد الكبير', 'Pragmatic Play', 'SLOTS', 'SLOTS', '96.7%', 'high', '🎣', '#0369a1', '#22c55e', 'hot', 10],
  ['Sugar Rush', 'سكر راش', 'Pragmatic Play', 'SLOTS', 'SLOTS', '96.5%', 'high', '🧁', '#c026d3', '#f472b6', undefined, 20],
  ['John Hunter', 'جون هنتر', 'Pragmatic Play', 'SLOTS', 'SLOTS', '96.5%', 'medium', '🏺', '#92400e', '#eab308', undefined, 20],
  ['Starlight Princess', 'أميرة النجوم', 'Pragmatic Play', 'SLOTS', 'SLOTS', '96.5%', 'high', '👑', '#7c3aed', '#f472b6', 'new', 20],
  ['Wild West Gold', 'ذهب الغرب', 'Pragmatic Play', 'SLOTS', 'SLOTS', '96.5%', 'high', '🤠', '#78350f', '#dc2626', undefined, 20],
  ['Chilli Heat', 'شطة حارة', 'Pragmatic Play', 'SLOTS', 'SLOTS', '96.5%', 'medium', '🌶️', '#b91c1c', '#f97316', undefined, 25],

  // ── NetEnt ────────────────────────────────────────────────────────────────
  ['Starburst', 'ستار بيرست', 'NetEnt', 'SLOTS', 'SLOTS', '96.1%', 'low', '💎', '#1e1b4b', '#22d3ee', 'top', 10],
  ['Book of Dead', 'كتاب الموتى', 'NetEnt', 'SLOTS', 'SLOTS', '94.2%', 'high', '📖', '#7c2d12', '#d97706', 'hot', 10],
  ['Gonzo’s Quest', 'رحلة جونزو', 'NetEnt', 'SLOTS', 'SLOTS', '96.0%', 'medium', '🗿', '#065f46', '#84cc16', undefined, 20],
  ['Dead or Alive 2', 'حياً أو ميتاً 2', 'NetEnt', 'SLOTS', 'SLOTS', '96.8%', 'high', '🤠', '#78350f', '#f59e0b', undefined, 9],
  ['Narcos', 'ناركوس', 'NetEnt', 'SLOTS', 'SLOTS', '96.2%', 'medium', '💵', '#14532d', '#eab308', undefined, 20],
  ['Jumanji', 'جومانجي', 'NetEnt', 'SLOTS', 'SLOTS', '96.4%', 'medium', '🐘', '#166534', '#fbbf24', undefined, 20],
  ['Twin Spin', 'توين سبين', 'NetEnt', 'SLOTS', 'SLOTS', '96.6%', 'low', '🎡', '#312e81', '#ec4899', undefined, 20],
  ['Blood Suckers', 'مصاصو الدماء', 'NetEnt', 'SLOTS', 'SLOTS', '98.0%', 'low', '🧛', '#450a0a', '#a855f7', undefined, 25],
  ['Jack and the Beanstalk', 'جاك والفاصوليا', 'NetEnt', 'SLOTS', 'SLOTS', '96.3%', 'medium', '🌱', '#14532d', '#a3e635', undefined, 20],
  ['Finn and the Swirly Spin', 'فين والدوامة', 'NetEnt', 'SLOTS', 'SLOTS', '96.6%', 'medium', '🌀', '#0e7490', '#f472b6', undefined, 0],

  // ── Play'n GO ─────────────────────────────────────────────────────────────
  ['Book of Ra Deluxe', 'كتاب رع', "Play'n GO", 'SLOTS', 'SLOTS', '95.0%', 'high', '🏺', '#78350f', '#f59e0b', 'top', 10],
  ['Reactoonz', 'رياكتونز', "Play'n GO", 'SLOTS', 'SLOTS', '96.5%', 'high', '👾', '#4c1d95', '#22d3ee', undefined, 0],
  ['Moon Princess', 'أميرة القمر', "Play'n GO", 'SLOTS', 'SLOTS', '96.5%', 'high', '🌙', '#312e81', '#f472b6', undefined, 0],
  ['Rise of Olympus', 'صعود أوليمبوس', "Play'n GO", 'SLOTS', 'SLOTS', '96.5%', 'high', '⚡', '#1e3a8a', '#facc15', undefined, 20],
  ['Legacy of Dead', 'إرث الموتى', "Play'n GO", 'SLOTS', 'SLOTS', '96.5%', 'high', '🏛️', '#7c2d12', '#fbbf24', undefined, 10],
  ['Fire Joker', 'جوكر النار', "Play'n GO", 'SLOTS', 'SLOTS', '96.2%', 'medium', '🔥', '#991b1b', '#fb923c', undefined, 5],
  ['Tome of Madness', 'كتاب الجنون', "Play'n GO", 'SLOTS', 'SLOTS', '96.5%', 'high', '🐙', '#064e3b', '#14b8a6', undefined, 0],
  ['Sizzling Spins', 'دوران ساخن', "Play'n GO", 'SLOTS', 'SLOTS', '96.5%', 'medium', '🌶️', '#7f1d1d', '#f97316', undefined, 20],

  // ── Evolution (live + tables) ─────────────────────────────────────────────
  ['Live Lightning Roulette', 'روليت البرق المباشر', 'Evolution', 'LIVE', 'ROULETTE', '97.3%', 'medium', '⚡', '#1e1b4b', '#f59e0b', 'top'],
  ['Live Crazy Time', 'كريزي تايم', 'Evolution', 'LIVE', 'PLINKO', '96.0%', 'high', '🎡', '#831843', '#f472b6', 'hot'],
  ['Live Monopoly', 'مونوبولي مباشر', 'Evolution', 'LIVE', 'PLINKO', '96.0%', 'medium', '🎩', '#14532d', '#22c55e'],
  ['Live Dream Catcher', 'صائد الأحلام', 'Evolution', 'LIVE', 'PLINKO', '96.6%', 'medium', '🪶', '#1e3a8a', '#a78bfa'],
  ['Live Speed Roulette', 'روليت سريع', 'Evolution', 'LIVE', 'ROULETTE', '97.3%', 'medium', '🎯', '#0f172a', '#ef4444'],
  ['Live Blackjack', 'بلاك جاك مباشر', 'Evolution', 'LIVE', 'BLACKJACK', '99.5%', 'low', '♠️', '#052e16', '#facc15'],
  ['Live Baccarat', 'باكارات مباشر', 'Evolution', 'LIVE', 'BLACKJACK', '98.9%', 'low', '🀄', '#4c0519', '#f43f5e'],
  ['Dragon Tiger', 'التنين والنمر', 'FORTRESS', 'TABLE', 'BLACKJACK', '96.7%', 'medium', '🐉', '#7f1d1d', '#eab308'],
  ['Limbo', 'ليمبو', 'FORTRESS', 'CRASH', 'CRASH', '99.0%', 'high', '📈', '#0c4a6e', '#22d3ee'],
  ['Live Dragon Tiger', 'دراغون تايغر', 'Evolution', 'LIVE', 'BLACKJACK', '96.7%', 'medium', '🐉', '#7f1d1d', '#eab308'],

  // ── Microgaming ───────────────────────────────────────────────────────────
  ['Mega Moolah', 'ميجا مولاه', 'Microgaming', 'SLOTS', 'SLOTS', '88.1%', 'high', '🦁', '#78350f', '#f59e0b', 'top', 25],
  ['Thunderstruck II', 'ثندرس্ট্রاك 2', 'Microgaming', 'SLOTS', 'SLOTS', '96.6%', 'medium', '⚡', '#1e3a8a', '#38bdf8', undefined, 243],
  ['Immortal Romance', 'رومانسية خالدة', 'Microgaming', 'SLOTS', 'SLOTS', '96.9%', 'medium', '🧛', '#3b0764', '#e11d48', undefined, 243],
  ['Avalon II', 'أفالون 2', 'Microgaming', 'SLOTS', 'SLOTS', '95.9%', 'medium', '⚔️', '#1e3a8a', '#94a3b8', undefined, 243],
  ['Jurassic Park', 'الحديقة الجوراسية', 'Microgaming', 'SLOTS', 'SLOTS', '96.7%', 'medium', '🦖', '#14532d', '#facc15', undefined, 243],
  ['Playboy Gold', 'بلاي بوي جولد', 'Microgaming', 'SLOTS', 'SLOTS', '96.3%', 'medium', '🐰', '#831843', '#f9a8d4', undefined, 100],
  ['Break da Bank Again', 'اكسر البنك', 'Microgaming', 'SLOTS', 'SLOTS', '95.4%', 'high', '🏦', '#065f46', '#fbbf24', undefined, 9],
  ['Agent Jane Blonde', 'العميلة جين', 'Microgaming', 'SLOTS', 'SLOTS', '96.5%', 'medium', '🕵️', '#0c4a6e', '#f43f5e', undefined, 243],

  // ── Playtech ──────────────────────────────────────────────────────────────
  ['Age of the Gods', 'عصر الآلهة', 'Playtech', 'SLOTS', 'SLOTS', '95.0%', 'medium', '🏛️', '#1e3a8a', '#f59e0b', undefined, 20],
  ['Gladiator', 'المجالد', 'Playtech', 'SLOTS', 'SLOTS', '94.0%', 'medium', '🗡️', '#78350f', '#dc2626', undefined, 25],
  ['Buffalo Blitz', 'بافلو بليتز', 'Playtech', 'SLOTS', 'SLOTS', '95.4%', 'high', '🐃', '#7c2d12', '#fbbf24', undefined, 4096],
  ['Great Blue', 'الأزرق العظيم', 'Playtech', 'SLOTS', 'SLOTS', '95.1%', 'medium', '🐋', '#0c4a6e', '#22d3ee', undefined, 25],
  ['Safari Heat', 'حرارة السفاري', 'Playtech', 'SLOTS', 'SLOTS', '94.1%', 'medium', '🦒', '#78350f', '#84cc16', undefined, 20],
  ['Frankie Dettori', 'فرانكي ديتوري', 'Playtech', 'SLOTS', 'SLOTS', '95.0%', 'medium', '🐎', '#14532d', '#eab308', undefined, 20],

  // ── Push Gaming ───────────────────────────────────────────────────────────
  ['Razor Shark', 'قرش موس', 'Push Gaming', 'SLOTS', 'SLOTS', '96.7%', 'high', '🦈', '#0c4a6e', '#22d3ee', 'hot', 0],
  ['Jammin’ Jars', 'جيمز جارز', 'Push Gaming', 'SLOTS', 'SLOTS', '96.8%', 'high', '🍯', '#7c2d12', '#f472b6', undefined, 0],
  ['Fat Rabbit', 'الأرنب السمين', 'Push Gaming', 'SLOTS', 'SLOTS', '96.5%', 'high', '🐰', '#166534', '#fb923c', undefined, 50],
  ['Wild Swarm', 'السرب المتوحش', 'Push Gaming', 'SLOTS', 'SLOTS', '96.5%', 'high', '🐝', '#78350f', '#facc15', undefined, 20],
  ['Mystery Museum', 'متحف الغموض', 'Push Gaming', 'SLOTS', 'SLOTS', '96.5%', 'high', '🏺', '#1e1b4b', '#a78bfa', undefined, 0],

  // ── Hacksaw Gaming ────────────────────────────────────────────────────────
  ['Wanted Dead or a Wild', 'مطلوب حي أو ميت', 'Hacksaw Gaming', 'SLOTS', 'SLOTS', '96.4%', 'high', '🤠', '#7c2d12', '#ef4444', 'hot', 15],
  ['Le Bandit', 'لو بانديت', 'Hacksaw Gaming', 'SLOTS', 'SLOTS', '96.3%', 'high', '🎭', '#4c1d95', '#f59e0b', undefined, 0],
  ['Chaos Crew', 'طاقم الفوضى', 'Hacksaw Gaming', 'SLOTS', 'SLOTS', '96.3%', 'high', '☠️', '#0f172a', '#f43f5e', undefined, 0],
  ['Stack’em', 'ستاك إم', 'Hacksaw Gaming', 'SLOTS', 'SLOTS', '96.3%', 'high', '🧱', '#1e3a8a', '#22d3ee', undefined, 0],
  ['RIP City', 'ريب سيتي', 'Hacksaw Gaming', 'SLOTS', 'SLOTS', '96.3%', 'high', '💀', '#111827', '#a3e635', undefined, 0],

  // ── Nolimit City ──────────────────────────────────────────────────────────
  ['San Quentin xWays', 'سان كوينتين', 'Nolimit City', 'SLOTS', 'SLOTS', '96.0%', 'high', '🔒', '#1f2937', '#f59e0b', undefined, 0],
  ['Mental', 'مينتال', 'Nolimit City', 'SLOTS', 'SLOTS', '96.0%', 'high', '🧠', '#111827', '#ef4444', undefined, 0],
  ['Tombstone RIP', 'تومبستون', 'Nolimit City', 'SLOTS', 'SLOTS', '96.0%', 'high', '🪦', '#292524', '#a8a29e', undefined, 0],
  ['Fire in the Hole', 'نار في الحفرة', 'Nolimit City', 'SLOTS', 'SLOTS', '96.0%', 'high', '💥', '#7c2d12', '#f97316', undefined, 0],
  ['Punk Toilet', 'بانك تواليت', 'Nolimit City', 'SLOTS', 'SLOTS', '94.0%', 'high', '🚽', '#111827', '#22d3ee', undefined, 0],

  // ── Relax Gaming ──────────────────────────────────────────────────────────
  ['Money Train 2', 'قطار المال 2', 'Relax Gaming', 'SLOTS', 'SLOTS', '96.4%', 'high', '🚂', '#78350f', '#f59e0b', 'top', 0],
  ['Money Train 3', 'قطار المال 3', 'Relax Gaming', 'SLOTS', 'SLOTS', '96.1%', 'high', '🚄', '#1e3a8a', '#facc15', 'new', 0],
  ['Temple Tumble', 'معبد تمبل', 'Relax Gaming', 'SLOTS', 'SLOTS', '96.2%', 'high', '🛕', '#14532d', '#fbbf24', undefined, 0],
  ['Beast Mode', 'وضع الوحش', 'Relax Gaming', 'SLOTS', 'SLOTS', '96.3%', 'high', '🐅', '#7c2d12', '#ef4444', undefined, 0],
  ['Snake Arena', 'حلبة الثعابين', 'Relax Gaming', 'SLOTS', 'SLOTS', '96.2%', 'high', '🐍', '#064e3b', '#84cc16', undefined, 0],

  // ── Red Tiger ─────────────────────────────────────────────────────────────
  ['Gonzo’s Gold', 'ذهب جونزو', 'Red Tiger', 'SLOTS', 'SLOTS', '95.7%', 'high', '🗿', '#14532d', '#eab308', undefined, 0],
  ['Dragon’s Fire', 'نار التنين', 'Red Tiger', 'SLOTS', 'SLOTS', '96.0%', 'high', '🐲', '#7f1d1d', '#f59e0b', undefined, 0],
  ['Lucky Little Devil', 'الشيطان الصغير', 'Red Tiger', 'SLOTS', 'SLOTS', '96.0%', 'high', '😈', '#450a0a', '#f43f5e', undefined, 0],
  ['Pirates’ Plenty', 'كنوز القراصنة', 'Red Tiger', 'SLOTS', 'SLOTS', '96.0%', 'high', '🏴‍☠️', '#0c4a6e', '#fbbf24', undefined, 0],
  ['Vault of Anubis', 'خزنة أنوبيس', 'Red Tiger', 'SLOTS', 'SLOTS', '96.0%', 'high', '🏺', '#78350f', '#facc15', undefined, 0],

  // ── Yggdrasil ─────────────────────────────────────────────────────────────
  ['Valley of the Gods', 'وادي الآلهة', 'Yggdrasil', 'SLOTS', 'SLOTS', '96.2%', 'high', '🏜️', '#7c2d12', '#fbbf24', undefined, 0],
  ['Vikings Go Berzerk', 'الفايكنج', 'Yggdrasil', 'SLOTS', 'SLOTS', '96.1%', 'medium', '🛡️', '#1e3a8a', '#94a3b8', undefined, 25],
  ['Nirvana', 'نيرفانا', 'Yggdrasil', 'SLOTS', 'SLOTS', '96.2%', 'high', '🕉️', '#4c1d95', '#22d3ee', undefined, 0],
  ['Holmes and the Stolen Stones', 'هولمز', 'Yggdrasil', 'SLOTS', 'SLOTS', '96.0%', 'medium', '🔍', '#1f2937', '#eab308', undefined, 0],
  ['Jungle Books', 'كتب الأدغال', 'Yggdrasil', 'SLOTS', 'SLOTS', '96.0%', 'high', '🐒', '#14532d', '#f59e0b', undefined, 0],

  // ── Quickspin ─────────────────────────────────────────────────────────────
  ['Big Bad Wolf', 'الذئب الكبير', 'Quickspin', 'SLOTS', 'SLOTS', '97.3%', 'medium', '🐺', '#78350f', '#fbbf24', undefined, 25],
  ['Sakura Fortune', 'ساكورا', 'Quickspin', 'SLOTS', 'SLOTS', '96.6%', 'high', '🌸', '#831843', '#f9a8d4', undefined, 40],
  ['Rapunzel', 'رابونزل', 'Quickspin', 'SLOTS', 'SLOTS', '96.3%', 'medium', '👸', '#4c1d95', '#facc15', undefined, 20],
  ['Dwarfs Gone Wild', 'الأقزام', 'Quickspin', 'SLOTS', 'SLOTS', '96.4%', 'high', '⛏️', '#1e3a8a', '#f59e0b', undefined, 0],
  ['Goldilocks', 'جولديلوكس', 'Quickspin', 'SLOTS', 'SLOTS', '96.1%', 'medium', '🐻', '#166534', '#fbbf24', undefined, 25],

  // ── Thunderkick ───────────────────────────────────────────────────────────
  ['Esqueleto Explosivo', 'الهيكل العظمي', 'Thunderkick', 'SLOTS', 'SLOTS', '96.0%', 'high', '💀', '#111827', '#f43f5e', undefined, 0],
  ['Flame Busters', 'كاسحو اللهب', 'Thunderkick', 'SLOTS', 'SLOTS', '96.1%', 'high', '🔥', '#7f1d1d', '#fb923c', undefined, 0],
  ['Pink Elephants', 'الفيلة الوردية', 'Thunderkick', 'SLOTS', 'SLOTS', '96.1%', 'high', '🐘', '#831843', '#f472b6', undefined, 0],
  ['Beat the Beast', 'اهزم الوحش', 'Thunderkick', 'SLOTS', 'SLOTS', '96.1%', 'high', '🐉', '#1e1b4b', '#a3e635', undefined, 0],

  // ── Betsoft ───────────────────────────────────────────────────────────────
  ['Book of Helios', 'كتاب هيليوس', 'Betsoft', 'SLOTS', 'SLOTS', '96.0%', 'high', '☀️', '#7c2d12', '#fbbf24', undefined, 10],
  ['Gypsy Rose', 'جيبسي روز', 'Betsoft', 'SLOTS', 'SLOTS', '96.0%', 'medium', '🌹', '#831843', '#f59e0b', undefined, 30],
  ['The Slotfather', 'عراب السلوتس', 'Betsoft', 'SLOTS', 'SLOTS', '95.0%', 'medium', '🎩', '#111827', '#eab308', undefined, 30],
  ['Good Girl Bad Girl', 'الفتاة الطيبة', 'Betsoft', 'SLOTS', 'SLOTS', '96.0%', 'medium', '😇', '#4c1d95', '#f472b6', undefined, 30],

  // ── Wazdan ────────────────────────────────────────────────────────────────
  ['9 Lions', '9 أسود', 'Wazdan', 'SLOTS', 'SLOTS', '96.1%', 'medium', '🦁', '#78350f', '#f59e0b', undefined, 9],
  ['Larry the Leprechaun', 'لاري الجني', 'Wazdan', 'SLOTS', 'SLOTS', '96.1%', 'medium', '🍀', '#14532d', '#a3e635', undefined, 20],
  ['Sizzling 777', '777 ساخن', 'Wazdan', 'SLOTS', 'SLOTS', '96.1%', 'medium', '7️⃣', '#7f1d1d', '#facc15', undefined, 5],
  ['Magic Stars 3', 'نجوم سحرية 3', 'Wazdan', 'SLOTS', 'SLOTS', '96.1%', 'medium', '⭐', '#1e1b4b', '#22d3ee', undefined, 5],

  // ── Booming Games ─────────────────────────────────────────────────────────
  ['Gold Vein', 'عرق الذهب', 'Booming Games', 'SLOTS', 'SLOTS', '96.0%', 'high', '⛏️', '#78350f', '#fbbf24', undefined, 20],
  ['Tiger’s Gift', 'هدية النمر', 'Booming Games', 'SLOTS', 'SLOTS', '96.0%', 'high', '🐯', '#7c2d12', '#f59e0b', undefined, 20],
  ['Dragon Essence', 'جوهر التنين', 'Booming Games', 'SLOTS', 'SLOTS', '96.0%', 'high', '🐉', '#14532d', '#ef4444', undefined, 20],

  // ── Endorphina ────────────────────────────────────────────────────────────
  ['Book of Santa', 'كتاب سانتا', 'Endorphina', 'SLOTS', 'SLOTS', '96.0%', 'high', '🎅', '#7f1d1d', '#f9a8d4', undefined, 10],
  ['Taboo', 'تابو', 'Endorphina', 'SLOTS', 'SLOTS', '96.0%', 'high', '💋', '#831843', '#f43f5e', undefined, 10],
  ['Lucky Streak 3', 'خط الحظ 3', 'Endorphina', 'SLOTS', 'SLOTS', '96.0%', 'medium', '🍀', '#14532d', '#facc15', undefined, 5],

  // ── BGaming ───────────────────────────────────────────────────────────────
  ['Bonanza Billion', 'بونانزا بليون', 'BGaming', 'SLOTS', 'SLOTS', '96.1%', 'high', '💎', '#4c1d95', '#22d3ee', undefined, 0],
  ['Elvis Frog', 'إلفيس فروغ', 'BGaming', 'SLOTS', 'SLOTS', '96.0%', 'high', '🐸', '#14532d', '#facc15', undefined, 0],
  ['Wild Cash', 'كاش بري', 'BGaming', 'SLOTS', 'SLOTS', '96.0%', 'high', '💰', '#78350f', '#22c55e', undefined, 0],

  // ── 3 Oaks ────────────────────────────────────────────────────────────────
  ['Sun of Egypt 3', 'شمس مصر 3', '3 Oaks Gaming', 'SLOTS', 'SLOTS', '96.0%', 'high', '☀️', '#7c2d12', '#fbbf24', undefined, 10],
  ['3 China Pots', 'أواني الصين', '3 Oaks Gaming', 'SLOTS', 'SLOTS', '96.0%', 'high', '🏮', '#7f1d1d', '#f59e0b', undefined, 10],

  // ── Crash / instant win ───────────────────────────────────────────────────
  ['Aviator', 'الطيار', 'Spribe', 'CRASH', 'CRASH', '97.0%', 'high', '✈️', '#7f1d1d', '#f43f5e', 'hot'],
  ['JetX', 'جيت إكس', 'SmartSoft', 'CRASH', 'CRASH', '97.0%', 'high', '🚀', '#1e3a8a', '#22d3ee'],
  ['Crash X', 'كراش إكس', 'Games Inc', 'CRASH', 'CRASH', '97.0%', 'high', '📈', '#064e3b', '#a3e635'],
  ['Spaceman', 'سبيس مان', 'Pragmatic Play', 'CRASH', 'CRASH', '96.5%', 'high', '👨‍🚀', '#1e1b4b', '#a78bfa', 'new'],
  ['Balloon', 'البالون', 'SmartSoft', 'CRASH', 'CRASH', '97.0%', 'high', '🎈', '#831843', '#f472b6'],
  ['Plinko', 'بلينكو', 'BGaming', 'ARCADE', 'PLINKO', '99.0%', 'medium', '🔻', '#0c4a6e', '#22d3ee', 'top'],
  ['Mines', 'الألغام', 'Spribe', 'ARCADE', 'PLINKO', '97.0%', 'high', '💣', '#111827', '#f59e0b'],
  ['Dice', 'النرد', 'BGaming', 'ARCADE', 'DICE', '99.0%', 'medium', '🎲', '#14532d', '#84cc16', 'top'],
  ['Keno', 'كينو', 'BGaming', 'LOTTERY', 'DICE', '96.0%', 'high', '🔢', '#4c1d95', '#f472b6'],
  ['Hi-Lo', 'هاي لو', 'BGaming', 'ARCADE', 'DICE', '97.0%', 'medium', '🔼', '#1e3a8a', '#38bdf8'],

  // ── Tables ────────────────────────────────────────────────────────────────
  ['European Roulette', 'الروليت الأوروبي', 'FORTRESS', 'TABLE', 'ROULETTE', '97.3%', 'medium', '🎡', '#052e16', '#facc15', 'exclusive'],
  ['American Roulette', 'الروليت الأمريكي', 'FORTRESS', 'TABLE', 'ROULETTE', '94.7%', 'medium', '🎯', '#4c0519', '#f43f5e'],
  ['French Roulette', 'الروليت الفرنسي', 'FORTRESS', 'TABLE', 'ROULETTE', '98.7%', 'low', '🥖', '#1e3a8a', '#e2e8f0'],
  ['Classic Blackjack', 'بلاك جاك كلاسيك', 'FORTRESS', 'TABLE', 'BLACKJACK', '99.5%', 'low', '♠️', '#052e16', '#facc15', 'exclusive'],
  ['Double Exposure', 'دوبل إكسبوجر', 'FORTRESS', 'TABLE', 'BLACKJACK', '99.6%', 'low', '♣️', '#111827', '#22d3ee'],
  ['Baccarat Punto Banco', 'باكارات', 'FORTRESS', 'TABLE', 'BLACKJACK', '98.9%', 'low', '🀄', '#4c0519', '#fbbf24'],
  ['Casino Hold’em', 'كازينو هولدم', 'FORTRESS', 'POKER', 'BLACKJACK', '97.8%', 'medium', '🃏', '#1e3a8a', '#ef4444'],
  ['Caribbean Stud', 'كاربيان ستاد', 'FORTRESS', 'POKER', 'BLACKJACK', '97.2%', 'medium', '🌴', '#064e3b', '#22d3ee'],
  ['Three Card Poker', 'بوكر 3 أوراق', 'FORTRESS', 'POKER', 'BLACKJACK', '97.4%', 'medium', '🂡', '#4c1d95', '#f472b6'],
  ['Video Poker Jacks', 'فيديو بوكر', 'FORTRESS', 'POKER', 'BLACKJACK', '99.5%', 'low', '🖥️', '#0f172a', '#38bdf8'],

  // ── Virtual sports / lottery ──────────────────────────────────────────────
  ['Virtual Football', 'كرة القدم الافتراضية', 'VSoft', 'VIRTUAL', 'DICE', '95.0%', 'medium', '⚽', '#14532d', '#a3e635'],
  ['Virtual Horse Racing', 'سباق الخيل', 'VSoft', 'VIRTUAL', 'DICE', '95.0%', 'medium', '🐎', '#78350f', '#fbbf24'],
  ['Virtual Greyhounds', 'سباق الكلاب', 'VSoft', 'VIRTUAL', 'DICE', '95.0%', 'medium', '🐕', '#1f2937', '#94a3b8'],
  ['Lucky Numbers', 'أرقام الحظ', 'FORTRESS', 'LOTTERY', 'DICE', '95.0%', 'high', '🍀', '#14532d', '#facc15'],
  ['Scratch Gold', 'اكشط الذهب', 'FORTRESS', 'LOTTERY', 'PLINKO', '95.0%', 'high', '🪙', '#78350f', '#fbbf24'],
  ['Wheel of Fortune', 'عجلة الحظ', 'FORTRESS', 'LOTTERY', 'PLINKO', '96.0%', 'high', '🎡', '#4c1d95', '#f472b6']
];

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const CASINO_CATALOG: CatalogGame[] = ROWS.map(
  ([nameEn, nameAr, provider, category, engine, rtp, volatility, symbol, c1, c2, badge, lines]) => ({
    slug: slugify(nameEn),
    nameEn,
    nameAr,
    provider,
    category,
    engine,
    rtp,
    volatility,
    symbol,
    c1,
    c2,
    badge,
    lines
  })
);

export const CATALOG_BY_SLUG = new Map(CASINO_CATALOG.map((g) => [g.slug, g]));

export function getCatalogGame(slug: string): CatalogGame | undefined {
  return CATALOG_BY_SLUG.get(slug);
}

export function catalogByCategory(category: CasinoCategory): CatalogGame[] {
  return CASINO_CATALOG.filter((g) => g.category === category);
}

export const CATALOG_COUNT = CASINO_CATALOG.length;

/** Provider wall with counts, sorted by catalogue size. */
export const PROVIDER_COUNTS = PROVIDERS.map((p) => ({
  name: p,
  count: CASINO_CATALOG.filter((g) => g.provider === p).length
}))
  .filter((p) => p.count > 0)
  .sort((a, b) => b.count - a.count);

/**
 * Games that share a category with `game`, closest first, excluding itself.
 * Used by the "more like this" rail on the play page so a player can hop
 * between titles instead of bouncing back to the lobby.
 */
export function relatedGames(game: CatalogGame, limit = 8): CatalogGame[] {
  const sameCat = CASINO_CATALOG.filter((g) => g.slug !== game.slug && g.category === game.category);
  const sameProv = CASINO_CATALOG.filter(
    (g) => g.slug !== game.slug && g.provider === game.provider && g.category !== game.category
  );
  const out: CatalogGame[] = [];
  for (const g of [...sameCat, ...sameProv]) {
    if (out.length >= limit) break;
    if (!out.some((x) => x.slug === g.slug)) out.push(g);
  }
  if (out.length < limit) {
    for (const g of CASINO_CATALOG) {
      if (out.length >= limit) break;
      if (g.slug !== game.slug && !out.some((x) => x.slug === g.slug)) out.push(g);
    }
  }
  return out;
}
