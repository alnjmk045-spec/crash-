import type { ClubGameKey } from '@prisma/client';

/**
 * The Club catalogue contains ONLY games FORTRESS actually runs. There are no
 * third-party logos, no fake "provider" labels and no non-working Play
 * buttons. Provider-backed slots are documented as pending contracts in
 * docs/CLUB_PROVIDERS.md and are not listed here until an adapter is live.
 */
export type ClubCategory = 'CLASSIC' | 'CRASH' | 'TABLE' | 'SLOTS';

export type ClubGame = {
  slug: string;
  game: ClubGameKey;
  category: ClubCategory;
  titleAr: string;
  titleEn: string;
  taglineAr: string;
  taglineEn: string;
  icon: string;
  accent: string;
  rtp: string;
  /** Theoretical RTP as a number, for docs and tests. */
  rtpValue: number;
  rulesAr: string[];
  rulesEn: string[];
};

export const CLUB_GAMES: ClubGame[] = [
  {
    slug: 'roulette',
    game: 'ROULETTE',
    category: 'CLASSIC',
    titleAr: 'روليت FORTRESS',
    titleEn: 'FORTRESS Roulette',
    taglineAr: 'عجلة أوروبية واحدة الصفر — 37 رقمًا',
    taglineEn: 'Single-zero European wheel — 37 numbers',
    icon: '🎡',
    accent: 'from-ruby-500/30 via-orange-500/20 to-amber-500/10',
    rtp: '97.30%',
    rtpValue: 0.973,
    rulesAr: [
      'العجلة تحتوي على 37 رقمًا من 0 إلى 36.',
      'الرهانات الداخلية على رقم واحد تدفع 35:1 (36× بما فيها الرهان).',
      'الرهانات الخارجية (أحمر/أسود، فردي/زوجي، منخفض/مرتفع) تدفع 1:1.',
      'الرهانات على دزينة أو عمود تدفع 2:1.',
      'الصفر يفوز فقط لرهان الصفر وليس للرهانات الخارجية.'
    ],
    rulesEn: [
      'The wheel has 37 numbers, 0 to 36.',
      'A straight number pays 35:1 (36× including stake).',
      'Outside bets (red/black, odd/even, low/high) pay 1:1.',
      'Dozen and column bets pay 2:1.',
      'Zero wins only the zero bet, not outside bets.'
    ]
  },
  {
    slug: 'blackjack',
    game: 'BLACKJACK',
    category: 'TABLE',
    titleAr: 'بلاك جاك FORTRESS',
    titleEn: 'FORTRESS Blackjack',
    taglineAr: 'ستة مجموعات، موزع يقف على 17',
    taglineEn: 'Six decks, dealer stands on 17',
    icon: '🃏',
    accent: 'from-emerald-500/30 via-teal-500/20 to-cyan-500/10',
    rtp: '99.50%',
    rtpValue: 0.995,
    rulesAr: [
      'الهدف الاقتراب من 21 دون تجاوزه.',
      'البلاك جاك الطبيعي يدفع 3:2.',
      'الفوز العادي يدفع 1:1، والتعادل يعيد الرهان.',
      'يمكنك الطلب أو الوقوف أو المضاعفة على أول ورقتين.',
      'الموزع يسحب حتى 17 أو أكثر.'
    ],
    rulesEn: [
      'Get as close to 21 as possible without busting.',
      'A natural blackjack pays 3:2.',
      'A normal win pays 1:1; a push returns the stake.',
      'You may hit, stand or double on the first two cards.',
      'The dealer draws to 17 or more.'
    ]
  },
  {
    slug: 'baccarat',
    game: 'BACCARAT',
    category: 'TABLE',
    titleAr: 'باكارات FORTRESS',
    titleEn: 'FORTRESS Baccarat',
    taglineAr: 'قواعد البنك القياسية — 8 مجموعات',
    taglineEn: 'Standard banker rules — 8 decks',
    icon: '🎴',
    accent: 'from-violet-500/30 via-fuchsia-500/20 to-pink-500/10',
    rtp: '98.94%',
    rtpValue: 0.9894,
    rulesAr: [
      'راهن على اللاعب أو البنك أو التعادل.',
      'اللاعب يفوز إذا كان مجموعه أقرب إلى 9.',
      'البنك يدفع 0.95:1 بعد العمولة، واللاعب 1:1، والتعادل 8:1.',
      'قواعد السحب الثالث تتبع قواعد الباكارات القياسية.',
      'إذا كان المجموع 8 أو 9 طبيعيًا يتوقف اللعب.'
    ],
    rulesEn: [
      'Bet on Player, Banker or Tie.',
      'Player wins with the total closer to 9.',
      'Banker pays 0.95:1 after commission, Player 1:1, Tie 8:1.',
      'Third-card drawing follows standard baccarat rules.',
      'A natural 8 or 9 stops the hand.'
    ]
  },
  {
    slug: 'dragon-tiger',
    game: 'DRAGON_TIGER',
    category: 'TABLE',
    titleAr: 'دراجون تايجر',
    titleEn: 'Dragon Tiger',
    taglineAr: 'ورقة واحدة لكل جانب — الأقوى يفوز',
    taglineEn: 'One card each — highest wins',
    icon: '🐉',
    accent: 'from-amber-500/30 via-red-500/20 to-rose-500/10',
    rtp: '92.31%',
    rtpValue: 0.9231,
    rulesAr: [
      'تُوزّع ورقة واحدة للتنين وورقة واحدة للنمر.',
      'الورقة الأعلى تفوز (الآس أعلى من الملك).',
      'راهن على التنين أو النمر وادفع 1:1.',
      'التعادل يدفع 8:1، ورهانات التنين/النمر تُعاد عند التعادل.'
    ],
    rulesEn: [
      'One card is dealt to Dragon and one to Tiger.',
      'The higher card wins (Ace is high).',
      'Bet Dragon or Tiger, paid 1:1.',
      'Tie pays 8:1; Dragon/Tiger bets push on a tie.'
    ]
  },
  {
    slug: 'sic-bo',
    game: 'SIC_BO',
    category: 'TABLE',
    titleAr: 'سيك بو',
    titleEn: 'Sic Bo',
    taglineAr: 'ثلاثة نرد — كبير، صغير، ومجموع',
    taglineEn: 'Three dice — big, small and totals',
    icon: '🎲',
    accent: 'from-sky-500/30 via-blue-500/20 to-indigo-500/10',
    rtp: '97.22%',
    rtpValue: 0.9722,
    rulesAr: [
      'يُرمى ثلاثة نرد في كل جولة.',
      'الكبير 11–17 والصغير 4–10، وكلاهما يخسر عند الثلاثي.',
      'الفردي/الزوجي يدفع 1:1 ويخسر عند الثلاثي.',
      'أي ثلاثي يدفع 30:1، والثلاثي المحدد يدفع 180:1.',
      'رهانات المجموع تدفع حسب جدول المجموع المنشور.'
    ],
    rulesEn: [
      'Three dice are rolled each round.',
      'Big is 11–17, Small is 4–10; both lose on a triple.',
      'Odd/even pays 1:1 and loses on a triple.',
      'Any triple pays 30:1; a specific triple pays 180:1.',
      'Total bets pay according to the published total table.'
    ]
  },
  {
    slug: 'crash',
    game: 'CRASH',
    category: 'CRASH',
    titleAr: 'كراش FORTRESS',
    titleEn: 'FORTRESS Crash',
    taglineAr: 'المضاعف يطير — اسحب قبل الانفجار',
    taglineEn: 'The multiplier flies — cash out in time',
    icon: '🚀',
    accent: 'from-blue-500/30 via-indigo-500/20 to-violet-500/10',
    rtp: '97.00%',
    rtpValue: 0.97,
    rulesAr: [
      'يبدأ المضاعف من 1.00 ويرتفع حتى نقطة انفجار سرية.',
      'اختر نقطة سحب آلية قبل بدء الجولة.',
      'إذا وصل المضاعف إلى نقطة السحب تربح الرهان × المضاعف.',
      'إذا انفجر قبل نقطة السحب تخسر الرهان.',
      'الحد الأقصى للمضاعف 1000×.'
    ],
    rulesEn: [
      'The multiplier starts at 1.00 and rises to a secret crash point.',
      'Choose an automatic cash-out before the round starts.',
      'If the multiplier reaches your target, you win stake × target.',
      'If it crashes first, the stake is lost.',
      'The maximum multiplier is 1000×.'
    ]
  },
  {
    slug: 'dice',
    game: 'DICE',
    category: 'CRASH',
    titleAr: 'النرد',
    titleEn: 'Dice',
    taglineAr: 'تحكم في نسبة الفوز والمضاعف',
    taglineEn: 'Control your win chance and multiplier',
    icon: '🎲',
    accent: 'from-emerald-500/30 via-lime-500/20 to-teal-500/10',
    rtp: '99.00%',
    rtpValue: 0.99,
    rulesAr: [
      'اختر هدفًا بين 2 و98 واتجاه الرهان (أعلى أو أقل).',
      'تُولّد نتيجة من 0.00 إلى 99.99 على الخادم.',
      'المضاعف = 99 ÷ نسبة الفوز.',
      'إذا تحقق الشرط تربح الرهان × المضاعف.'
    ],
    rulesEn: [
      'Pick a target between 2 and 98 and bet over or under.',
      'A result from 0.00 to 99.99 is generated server-side.',
      'Multiplier = 99 ÷ win chance.',
      'If the condition holds you win stake × multiplier.'
    ]
  },
  {
    slug: 'mines',
    game: 'MINES',
    category: 'CRASH',
    titleAr: 'مناجم',
    titleEn: 'Mines',
    taglineAr: 'اكشف النجوم وتجنب الألغام',
    taglineEn: 'Reveal stars, avoid the mines',
    icon: '💣',
    accent: 'from-orange-500/30 via-amber-500/20 to-yellow-500/10',
    rtp: '97.00%',
    rtpValue: 0.97,
    rulesAr: [
      'شبكة 5×5 تحتوي على عدد تختاره من الألغام.',
      'اختر عددًا من المربعات الآمنة قبل بدء الجولة.',
      'كل مربع آمن يرفع المضاعف وفق الاحتمالات الرياضية.',
      'إذا ظهر لغم تخسر الرهان بالكامل.'
    ],
    rulesEn: [
      'A 5×5 grid hides the number of mines you choose.',
      'Pick how many safe tiles to reveal before the round.',
      'Each safe tile raises the multiplier by the true odds.',
      'If a mine appears, the whole stake is lost.'
    ]
  },
  {
    slug: 'plinko',
    game: 'PLINKO',
    category: 'CRASH',
    titleAr: 'بلينكو',
    titleEn: 'Plinko',
    taglineAr: '8 / 12 / 16 صفًا — حتى 1000×',
    taglineEn: '8 / 12 / 16 rows — up to 1000×',
    icon: '🔻',
    accent: 'from-cyan-500/30 via-sky-500/20 to-blue-500/10',
    rtp: '99.00%',
    rtpValue: 0.99,
    rulesAr: [
      'اختر عدد الصفوف (8 أو 12 أو 16) ومستوى المخاطرة.',
      'تسقط الكرة عبر الصفوف وتنتهي في أحد الجيوب.',
      'كل جيب له مضاعف منشور في جدول اللعبة.',
      'النتيجة تُحسب على الخادم من مسار عشوائي موثّق.'
    ],
    rulesEn: [
      'Choose rows (8, 12 or 16) and a risk level.',
      'The ball falls through the rows into a pocket.',
      'Each pocket has a published multiplier.',
      'The result is computed server-side from a verifiable random path.'
    ]
  },
  {
    slug: 'wheel',
    game: 'WHEEL',
    category: 'CRASH',
    titleAr: 'عجلة الحظ',
    titleEn: 'Wheel of Fortune',
    taglineAr: '24 قطاعًا — حتى 10×',
    taglineEn: '24 segments — up to 10×',
    icon: '🎯',
    accent: 'from-fuchsia-500/30 via-purple-500/20 to-violet-500/10',
    rtp: '97.08%',
    rtpValue: 0.9708,
    rulesAr: [
      'عجلة من 24 قطاعًا متساوي الاحتمال.',
      'كل قطاع له مضاعف منشور من 0× إلى 10×.',
      'تربح الرهان × مضاعف القطاع الذي تتوقف عنده العجلة.',
      'المجموع النظري للعائد 97.08%.'
    ],
    rulesEn: [
      'A wheel with 24 equally likely segments.',
      'Each segment has a published multiplier from 0× to 10×.',
      'You win stake × the multiplier of the landing segment.',
      'The theoretical return is 97.08%.'
    ]
  },
  {
    slug: 'limbo',
    game: 'LIMBO',
    category: 'CRASH',
    titleAr: 'ليمبو',
    titleEn: 'Limbo',
    taglineAr: 'اختر المضاعف — حتى 1000×',
    taglineEn: 'Pick your multiplier — up to 1000×',
    icon: '🚀',
    accent: 'from-sky-500/30 via-cyan-500/20 to-teal-500/10',
    rtp: '97.00%',
    rtpValue: 0.97,
    rulesAr: [
      'تختار مضاعفًا مستهدفًا بين 1.01× و1000×.',
      'يُسحب «نقطة انفجار» عشوائية موثّقة بنفس توزيع لعبة كراش.',
      'تربح إذا وصلت نقطة الانفجار إلى المضاعف المستهدف أو تجاوزته.',
      'المكافأة = الرهان × المضاعف المستهدف، والعائد النظري 97% لأي هدف.'
    ],
    rulesEn: [
      'You pick a target multiplier between 1.01× and 1000×.',
      'A provably-fair crash point is drawn from the same distribution as Crash.',
      'You win if the crash point reaches or exceeds your target.',
      'Payout = stake × target. The theoretical return is 97% at every target.'
    ]
  },
  {
    slug: 'tower',
    game: 'TOWER',
    category: 'CRASH',
    titleAr: 'البرج',
    titleEn: 'Tower',
    taglineAr: 'اصعد الطوابق واختر التحدي',
    taglineEn: 'Climb the floors, pick your difficulty',
    icon: '🏰',
    accent: 'from-emerald-500/30 via-green-500/20 to-lime-500/10',
    rtp: '97.00%',
    rtpValue: 0.97,
    rulesAr: [
      'اختر الصعوبة (سهل: 3 خلايا آمنة من 4، متوسط: 2 من 3، صعب: 1 من 2).',
      'اختر عدد الطوابق من 1 إلى 10.',
      'كل طابق تتجاوزه يضاعف رصيدك حسب 1/احتمال النجاة.',
      'تُطبّق حافة المنزل 3% مرة واحدة عند التسوية، لا في كل طابق.'
    ],
    rulesEn: [
      'Choose difficulty (easy: 3 safe of 4, medium: 2 of 3, hard: 1 of 2).',
      'Choose between 1 and 10 floors.',
      'Each cleared floor multiplies your balance by 1 / survival chance.',
      'The 3% house edge is applied once at settlement, not per floor.'
    ]
  },
  {
    slug: 'hi-lo',
    game: 'HILO',
    category: 'TABLE',
    titleAr: 'هاي-لو',
    titleEn: 'Hi-Lo',
    taglineAr: 'أعلى أم أقل؟ الاحتمال معلن',
    taglineEn: 'Higher or lower? The odds are published',
    icon: '🃏',
    accent: 'from-indigo-500/30 via-blue-500/20 to-sky-500/10',
    rtp: '97.00%',
    rtpValue: 0.97,
    rulesAr: [
      'تُعرض ورقة واحدة من مجموعة واحدة (52 ورقة).',
      'تتوقع أن تكون الورقة التالية أعلى أو أقل.',
      'التعادل يخسر، والمضاعف = 0.97 ÷ احتمال الفوز المعلن.',
      'إذا كان التوقع مستحيلًا (أعلى من K أو أقل من A) يُرد الرهان كاملًا.'
    ],
    rulesEn: [
      'One card is shown from a single 52-card deck.',
      'You predict whether the next card is higher or lower.',
      'Ties lose. The multiplier is 0.97 ÷ the published win chance.',
      'An impossible guess (higher than a King, lower than an Ace) is void and refunded.'
    ]
  },
  {
    slug: 'craps',
    game: 'CRAPS',
    category: 'TABLE',
    titleAr: 'كريبس',
    titleEn: 'Craps',
    taglineAr: 'خط المرور — 98.6% عائد',
    taglineEn: 'Pass line — 98.6% return',
    icon: '🎲',
    accent: 'from-rose-500/30 via-red-500/20 to-orange-500/10',
    rtp: '98.60%',
    rtpValue: 0.986,
    rulesAr: [
      'رمية الافتتاح: 7 أو 11 تفوز فورًا، و2 أو 3 أو 12 تخسر فورًا.',
      'أي رقم آخر يصبح «النقطة».',
      'يستمر الرمي حتى تتكرر النقطة (فوز) أو يظهر 7 (خسارة).',
      'الرهان يدفع 1:1، والعائد النظري 98.6%.'
    ],
    rulesEn: [
      'Come-out roll: 7 or 11 wins immediately; 2, 3 or 12 loses immediately.',
      'Any other total becomes the point.',
      'Rolling continues until the point repeats (win) or a 7 appears (lose).',
      'The bet pays 1:1. Theoretical return is 98.6%.'
    ]
  },
  {
    slug: 'poker',
    game: 'POKER',
    category: 'TABLE',
    titleAr: 'بوكر ثلاث أوراق',
    titleEn: 'Three-Card Poker',
    taglineAr: 'أنت ضد الموزّع',
    taglineEn: 'You against the dealer',
    icon: '♠️',
    accent: 'from-slate-500/30 via-zinc-500/20 to-stone-500/10',
    rtp: '95.61%',
    rtpValue: 0.9561,
    rulesAr: [
      'تأخذ أنت والموزّع ثلاث أوراق لكل منهما من مجموعة واحدة.',
      'ترتيب الأيدي: أعلى ورقة، زوج، فلاش، ستريت، ثلاث متشابهة، ستريت فلاش.',
      'تربح إذا تفوّقت يدك على الموزّع، والتعادل يرد الرهان.',
      'جدول الدفع: زوج 1.3×، فلاش 3.3×، ستريت 5.2×، ثلاث 21×، ستريت فلاش 27.5×.'
    ],
    rulesEn: [
      'You and the dealer each get three cards from a single deck.',
      'Hand order: high card, pair, flush, straight, three of a kind, straight flush.',
      'You win if your hand beats the dealer; a tie returns the stake.',
      'Paytable: pair 1.3×, flush 3.3×, straight 5.2×, trips 21×, straight flush 27.5×.'
    ]
  },
  {
    slug: 'slots',
    game: 'SLOTS',
    category: 'SLOTS',
    titleAr: 'سلوتس FORTRESS',
    titleEn: 'FORTRESS Slots',
    taglineAr: '3 بكرات — خط دفع واحد — 95.5% عائد',
    taglineEn: '3 reels — one payline — 95.5% return',
    icon: '🎰',
    accent: 'from-amber-500/30 via-yellow-500/20 to-orange-500/10',
    rtp: '95.51%',
    rtpValue: 0.9551,
    rulesAr: [
      'ثلاث بكرات، وكل بكرة مستقلة وموزونة.',
      'ثلاثة رموز متشابهة تدفع حسب الجدول: كرزة 10.5×، ليمون 12.6×، جرس 21×، بار 42×، سبعة 115×، ألماسة 230×.',
      'كرزتان فقط تدفعان 1×.',
      'لا يوجد wild ولا scatter ولا جاكبوت تدريجي — العائد المعلن هو العائد الحقيقي.'
    ],
    rulesEn: [
      'Three independent, weighted reels.',
      'Three matching symbols pay per the table: cherry 10.5×, lemon 12.6×, bell 21×, bar 42×, seven 115×, diamond 230×.',
      'Exactly two cherries pay 1×.',
      'No wild, no scatter, no progressive jackpot — the published RTP is the real RTP.'
    ]
  }
];

export const CLUB_CATEGORIES: { key: ClubCategory; titleAr: string; titleEn: string; blurbAr: string; blurbEn: string }[] = [
  {
    key: 'CLASSIC',
    titleAr: 'ألعاب الطاولة الكلاسيكية',
    titleEn: 'Classic Table Games',
    blurbAr: 'روليت، بلاك جاك، باكارات، دراجون تايجر، سيك بو.',
    blurbEn: 'Roulette, Blackjack, Baccarat, Dragon Tiger, Sic Bo.'
  },
  {
    key: 'CRASH',
    titleAr: 'ألعاب السرعة والكراش',
    titleEn: 'Crash & Instant',
    blurbAr: 'كراش، نرد، مناجم، بلينكو، عجلة الحظ.',
    blurbEn: 'Crash, Dice, Mines, Plinko, Wheel.'
  },
  {
    key: 'TABLE',
    titleAr: 'طاولات إضافية',
    titleEn: 'More Tables',
    blurbAr: 'بلاك جاك وباكارات ضمن طاولات متعددة.',
    blurbEn: 'Blackjack and Baccarat among the table lineup.'
  },
  {
    key: 'SLOTS',
    titleAr: 'سلوتس',
    titleEn: 'Slots',
    blurbAr: 'سلوتس أصلية بثلاث بكرات وخط دفع واحد وعائد معلن.',
    blurbEn: 'Original three-reel slots with one payline and a published RTP.'
  }
];

export function findClubGame(slug: string) {
  return CLUB_GAMES.find((g) => g.slug === slug) ?? null;
}

export function findClubGameByKey(game: ClubGameKey) {
  return CLUB_GAMES.find((g) => g.game === game) ?? null;
}
