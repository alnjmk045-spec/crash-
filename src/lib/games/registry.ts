/**
 * FORTRESS V4.0 — single source of truth for the game catalogue.
 *
 * Every entry is either:
 *  - `casino`: a chance game whose outcome is produced on the server from the
 *    provably-fair seed triple and settled through the points ledger.
 *  - `skill`: a deterministic game of skill. The client runs the rules, the
 *    server issues the session, caps the score and validates the answer key
 *    where one exists (Sudoku, Trivia).
 */

export type GameCategory = 'classic' | 'modern' | 'skill';

export type GameEntry = {
  slug: string;
  category: GameCategory;
  mode: 'casino' | 'skill';
  /** Prisma `CasinoGameKind` for casino games. */
  casinoKind?: string;
  titleAr: string;
  titleEn: string;
  taglineAr: string;
  taglineEn: string;
  icon: string;
  accent: string;
  rtp: string;
  demo: boolean;
  rulesAr: string[];
  rulesEn: string[];
  tutorialAr: string[];
  tutorialEn: string[];
};

export const GAME_CATEGORIES: { key: GameCategory; titleAr: string; titleEn: string; blurbAr: string; blurbEn: string }[] = [
  {
    key: 'classic',
    titleAr: 'كلاسيك كازينو',
    titleEn: 'Classic Casino',
    blurbAr: 'طاولات ورقية وعجلات وأرقام بقواعد واضحة واحتمالات منشورة.',
    blurbEn: 'Card tables, wheels and numbers with clear rules and published odds.'
  },
  {
    key: 'modern',
    titleAr: 'ألعاب أصلية حديثة',
    titleEn: 'Modern Originals',
    blurbAr: 'ألعاب أصلية سريعة بمضاعفات متدرجة وشفافية كاملة.',
    blurbEn: 'Fast original games with tiered multipliers and full transparency.'
  },
  {
    key: 'skill',
    titleAr: 'ألعاب المهارة',
    titleEn: 'Skill Games',
    blurbAr: 'لا حظ هنا — منطق وقواعد وتدريب ومكافآت على الأداء.',
    blurbEn: 'No luck involved — logic, rules, practice and performance rewards.'
  }
];

const RULES = {
  slots: {
    ar: [
      'تدور 3 بكرات، وكل بكرة تختار رمزًا واحدًا من 6 رموز بأوزان مختلفة.',
      'ثلاثة رموز متطابقة تدفع من 3× إلى 60× حسب الرمز.',
      'أي زوج متطابق يدفع 1.4× من الرهان.',
      'النتيجة تُحسب على الخادم من بذرة مُلتزَم بها قبل الجولة.'
    ],
    en: [
      'Three reels spin, each picking one of six weighted symbols.',
      'Three of a kind pays 3x to 60x depending on the symbol.',
      'Any matching pair pays 1.4x the stake.',
      'The outcome is produced server-side from a seed committed before the round.'
    ]
  },
  roulette: {
    ar: [
      'عجلة أوروبية واحدة الصفر (37 رقمًا).',
      'الرهانات الخارجية: أحمر/أسود، زوجي/فردي، منخفض/مرتفع تدفع 2×.',
      'دزينة (1–12، 13–24، 25–36) تدفع 3×.',
      'الرقم المباشر يدفع 36×، والصفر يفوز للبنك في الرهانات الخارجية.'
    ],
    en: [
      'Single-zero European wheel (37 numbers).',
      'Outside bets — red/black, even/odd, low/high — pay 2x.',
      'Dozens (1–12, 13–24, 25–36) pay 3x.',
      'A straight number pays 36x; zero loses all outside bets.'
    ]
  },
  americanRoulette: {
    ar: [
      'عجلة أمريكية بصفرين (0 و 00) — 38 خانة.',
      'الاحتمالات أقل من الأوروبية بسبب الصفر الإضافي.',
      'الرهانات الخارجية تدفع 2×، والدزينة 3×، والرقم المباشر 36×.',
      'صفر أو 00 يخسران كل الرهانات الخارجية.'
    ],
    en: [
      'Double-zero American wheel (0 and 00) — 38 pockets.',
      'House edge is higher than European because of the extra zero.',
      'Outside bets pay 2x, dozens 3x, a straight number 36x.',
      '0 or 00 loses every outside bet.'
    ]
  },
  blackjack: {
    ar: [
      'الهدف الاقتراب من 21 دون تجاوزها.',
      'الآس = 1 أو 11، الصور = 10، والورق الرقمي بقيمته.',
      'الضرب يضيف ورقة، الوقوف ينهي دورك، المضاعفة تضاعف الرهان لورقة واحدة.',
      'البنك يقف على 17 أو أكثر. البلاك جاك يدفع 2.5×.'
    ],
    en: [
      'Get as close to 21 as possible without busting.',
      'Ace = 1 or 11, face cards = 10, number cards at face value.',
      'Hit draws a card, stand ends your turn, double doubles the stake for one card.',
      'The dealer stands on 17+. Blackjack pays 2.5x.'
    ]
  },
  baccarat: {
    ar: [
      'ورقتان لكل من اللاعب والبنك، والهدف أقرب مجموع إلى 9.',
      'الآس = 1، والصور = 0، والورق الرقمي بقيمته، والمجموع يُؤخذ modulo 10.',
      'اللاعب يسحب ورقة ثالثة إذا كان مجموعه 0–5، والبنك وفق جدول السحب القياسي.',
      'الرهان على اللاعب يدفع 2×، والبنك 1.95×، والتعادل 8×.'
    ],
    en: [
      'Player and banker each get two cards; closest total to 9 wins.',
      'Ace = 1, face cards = 0, number cards at face value, totals modulo 10.',
      'Player draws a third card on 0–5; the banker follows the standard drawing table.',
      'Player bet pays 2x, banker 1.95x, tie 8x.'
    ]
  },
  sicBo: {
    ar: [
      'ثلاثة أحجار نرد تُرمى معًا.',
      'رهان الصغير (4–10) والكبير (11–17) يدفع 2× ويخسر عند ثلاثية.',
      'رهان مجموع محدد يدفع حسب احتمال المجموع (6× إلى 60×).',
      'رهان الثلاثية المتطابقة يدفع 30×.'
    ],
    en: [
      'Three dice are rolled together.',
      'Small (4–10) and big (11–17) pay 2x and lose on triples.',
      'A specific total pays according to its probability (6x to 60x).',
      'Any triple pays 30x.'
    ]
  },
  keno: {
    ar: [
      'اختر من 1 إلى 10 أرقام من 1 إلى 80.',
      'يسحب النظام 20 رقمًا عشوائيًا.',
      'الدفع يتدرج حسب عدد الأرقام المختارة وعدد المصاب منها.',
      'كل جولة تُسجَّل مع بصمة البذرة للتحقق.'
    ],
    en: [
      'Pick 1 to 10 numbers from 1 to 80.',
      'The system draws 20 random numbers.',
      'Payouts scale with how many picks you made and how many hit.',
      'Every round is stored with its seed hash for verification.'
    ]
  },
  crash: {
    ar: [
      'المضاعف يبدأ من 1× ويصعد حتى ينفجر.',
      'اسحب قبل الانفجار لتحصل على الرهان × المضاعف الحالي.',
      'إذا انفجر قبل السحب تخسر الرهان بالكامل.',
      'نقطة الانفجار تُحسب على الخادم قبل بدء الجولة.'
    ],
    en: [
      'The multiplier starts at 1x and climbs until it crashes.',
      'Cash out before the crash to win stake × current multiplier.',
      'If it crashes first, the stake is lost.',
      'The crash point is computed server-side before the round starts.'
    ]
  },
  plinko: {
    ar: [
      'الكرة تسقط عبر 8 أو 12 أو 16 صفًا من الدبابيس.',
      'كل ارتداد يمين أو يسار يحدده الخادم.',
      'المضاعف يعتمد على الحاوية التي تصل إليها الكرة.',
      'الحواف تدفع أعلى قيمة لكن احتمالها أقل.'
    ],
    en: [
      'The ball falls through 8, 12 or 16 rows of pegs.',
      'Every left/right bounce is decided by the server.',
      'The multiplier depends on the bucket the ball lands in.',
      'Edge buckets pay the most but are the least likely.'
    ]
  },
  mines: {
    ar: [
      'لوحة 5×5 فيها عدد من الألغام يختاره اللاعب (1–24).',
      'كل مربع آمن تفتحه يرفع المضاعف.',
      'يمكنك السحب في أي وقت للحصول على الرهان × المضاعف.',
      'فتح مربع به لغم يخسر الرهان بالكامل.'
    ],
    en: [
      'A 5×5 board with 1–24 mines chosen by the player.',
      'Each safe tile you reveal raises the multiplier.',
      'Cash out at any time to win stake × multiplier.',
      'Revealing a mine loses the whole stake.'
    ]
  },
  wheel: {
    ar: [
      'عجلة 54 قطاعًا بمضاعفات من 0× إلى 50×.',
      'تدفع العجلة حسب القطاع الذي يتوقف عنده المؤشر.',
      'توزيع القطاعات منشور في صفحة اللعبة.',
      'القطاع يُختار على الخادم من البذرة.'
    ],
    en: [
      'A 54-segment wheel with multipliers from 0x to 50x.',
      'The wheel pays according to where the pointer stops.',
      'The segment distribution is published on the game page.',
      'The segment is chosen server-side from the seed.'
    ]
  },
  diceArena: {
    ar: [
      'حجران لك وحجران للخصم (البنك).',
      'الفائز من يجمع أعلى مجموع.',
      'يمكنك اختيار هدف أعلى/أقل لمضاعفة أعلى.',
      'النتيجة تُحسب على الخادم.'
    ],
    en: [
      'You roll two dice, the house rolls two.',
      'Highest total wins.',
      'Choose an over/under target for bigger multipliers.',
      'The result is computed server-side.'
    ]
  },
  numberChallenge: {
    ar: [
      'اختر رقمًا من 0 إلى 36 ثم راهن على خصائصه.',
      'الخادم يسحب رقمًا واحدًا ويطابق الخصائص.',
      'يمكنك الجمع بين خاصيتين (زوجي وأحمر) بمضاعف 4×.',
      'الصفر يخسر الخصائص الزوجية والفردية.'
    ],
    en: [
      'Pick a number 0–36 and bet on its properties.',
      'The server draws one number and matches the properties.',
      'Combine two properties (even + red) for a 4x multiplier.',
      'Zero loses both even and odd properties.'
    ]
  },
  olympus: {
    ar: [
      'شبكة 6×5: 8 رموز متطابقة أو أكثر في أي مكان تدفع.',
      'كلما زاد عدد الرموز المتطابقة زادت الجائزة (8 و10 و12 فأكثر).',
      '4 صواعق أو أكثر تطلق لفات مجانية (10 لفات، و5 إضافية لكل صاعقة زائدة) والمضاعفات تتراكم طوال اللفات.',
      'في الجولة الرابحة قد تضرب صواعق زيوس وتضاعف الفوز حتى 100×.',
      'نقاط ترفيهية للعب فقط، والنتيجة تُحسب على الخادم من بذرة موثقة.'
    ],
    en: [
      '6x5 grid: 8 or more matching symbols anywhere pay.',
      'More matches pay more (8, 10 and 12+ tiers).',
      '4 or more lightning bolts start free spins (10, plus 5 per extra bolt). Orbs stack into a running multiplier for the whole bonus.',
      'On a winning spin, Zeus lightning orbs can multiply the win up to 100x.',
      'Entertainment points only; the result is computed server-side from a committed seed.'
    ]
  },
  crystal: {
    ar: [
      'شبكة 7×7: اجمع 5 جواهر أو أكثر من نفس اللون متلاصقة أفقياً أو رأسياً.',
      'الجواهر الفايزة تختفي وتنزل جواهر جديدة حتى لا يبقى تجمع رابح.',
      'العملة الذهبية رمز بديل يكمّل أي لون في التجمع.',
      'كلما كبر التجمع (5، 6، 7، 8، 9+) زاد الدفع.',
      'نقاط ترفيهية للعب فقط، والنتيجة تُحسب على الخادم من بذرة موثقة.'
    ],
    en: [
      '7x7 grid: match 5 or more same-colour gems touching horizontally or vertically.',
      'Winning gems vanish and new gems drop in until no winning cluster is left.',
      'The gold coin is a wild that completes any colour in a cluster.',
      'Bigger clusters (5, 6, 7, 8, 9+) pay more.',
      'Entertainment points only; the result is computed server-side from a committed seed.'
    ]
  },
  texasHoldem: {
    ar: [
      'مبارزة رأس برأس ضد البنك: ورقتان لك وورقتان للبنك وخمس أوراق مشتركة.',
      'أفضل خمس أوراق تُكوّن اليد.',
      'ترتيب الأيدي: أعلى كارت، زوج، زوجان، ثلاثية، ستريت، فلاش، فُل هاوس، أربعة، ستريت فلاش.',
      'الرهان ثابت لكل مرحلة، ويمكنك الانسحاب أو المواصلة.'
    ],
    en: [
      'Heads-up against the house: two hole cards each and five community cards.',
      'Your best five cards form the hand.',
      'Hand order: high card, pair, two pair, trips, straight, flush, full house, quads, straight flush.',
      'Betting is fixed per street; you may fold or continue.'
    ]
  },
  chess: {
    ar: [
      'شطرنج كامل القواعد ضد محرك بسيط على الجهاز.',
      'الحركات غير القانونية مرفوضة، وكش الملك يُلزمك بالرد.',
      'الترقية والتبييت والأخذ العابر مدعومة.',
      'المكافأة على أساس نتيجة المباراة وعدد الحركات.'
    ],
    en: [
      'Full-rules chess against a local engine.',
      'Illegal moves are rejected and check must be answered.',
      'Promotion, castling and en passant are supported.',
      'Rewards are based on the result and move count.'
    ]
  },
  checkers: {
    ar: [
      'لعبة الداما على لوحة 8×8 ضد محرك محلي.',
      'الأخذ إلزامي عند توفره، والقطع تتجه للأمام فقط.',
      'الوصول للصف الأخير يرقّي القطعة إلى ملكة.',
      'الفائز من يلتهم كل قطع الخصم أو يحصرها.'
    ],
    en: [
      'Checkers on an 8×8 board against a local engine.',
      'Captures are mandatory when available; men move forward only.',
      'Reaching the last row promotes a man to king.',
      'Win by capturing every piece or blocking the opponent.'
    ]
  },
  dominoes: {
    ar: [
      'دومينو مزدوج-ستة ضد محرك محلي.',
      'كل لاعب 7 قطع، والبداية بأعلى قطعة مزدوجة.',
      'يجب مطابقة أحد طرفي القطعة المفتوحة.',
      'الفائز من يفرغ يده أولًا، والمجموع المتبقي يحدد النقاط.'
    ],
    en: [
      'Double-six dominoes against a local engine.',
      'Each side starts with seven tiles, highest double leads.',
      'You must match an open end of the chain.',
      'Win by emptying your hand; remaining pips decide the score.'
    ]
  },
  sudoku: {
    ar: [
      'شبكة 9×9 تُولَّد على الخادم مع حلّها.',
      'املأ الفراغات بحيث يحتوي كل صف وعمود ومربع 3×3 على 1–9 مرة واحدة.',
      'التحقق يتم على الخادم مقابل الحل المخزَّن.',
      'المكافأة على أساس الوقت وعدد الأخطاء.'
    ],
    en: [
      'A 9×9 grid generated on the server together with its solution.',
      'Fill the blanks so every row, column and 3×3 box contains 1–9 exactly once.',
      'Validation happens server-side against the stored solution.',
      'Rewards depend on time taken and mistakes.'
    ]
  },
  trivia: {
    ar: [
      '10 أسئلة عامة بمؤقت لكل سؤال.',
      'الأسئلة والأجوبة الصحيحة تبقى على الخادم.',
      'الإجابة الصحيحة = 10 نقاط، والسرعة تمنح مكافأة إضافية.',
      'النتيجة النهائية تُحسب على الخادم فقط.'
    ],
    en: [
      'Ten general-knowledge questions with a timer per question.',
      'Questions and correct answers stay on the server.',
      'A correct answer is 10 points; speed adds a bonus.',
      'The final score is computed server-side only.'
    ]
  },
  memory: {
    ar: [
      'اقلب البطاقات وطابق كل زوجين.',
      'عدد المحاولات والوقت يؤثران على النتيجة.',
      'اللوحة تُولَّد من بذرة يرسلها الخادم.',
      'المكافأة محدودة بسقف يومي.'
    ],
    en: [
      'Flip cards and match every pair.',
      'Moves and time affect your score.',
      'The board is generated from a server-issued seed.',
      'Rewards are capped by a daily limit.'
    ]
  },
  reaction: {
    ar: [
      'انتظر تحول الشاشة للأخضر ثم اضغط بأسرع ما يمكن.',
      'الضغط المبكر يُحتسب خطأً.',
      'خمس محاولات، ويُؤخذ المتوسط.',
      'النتيجة تُقيَّم على الخادم ضمن حدود زمنية معقولة.'
    ],
    en: [
      'Wait for the screen to turn green, then tap as fast as you can.',
      'Tapping early counts as a fault.',
      'Five attempts; the average is scored.',
      'The result is validated server-side within plausible limits.'
    ]
  },
  dragonTiger: {
    ar: [
      'ورقة واحدة للتنين وورقة واحدة للنمر، والنتيجة تُحسب على الخادم.',
      'الأعلى يفوز، والورقتان المتساويتان تعادل.',
      'التعادل يدفع 12×، والجانبان يدفعان 2×.',
      'الشرائح ترفيهية بلا قيمة نقدية ولا تُحوَّل لفلوس.'
    ],
    en: [
      'One card to the dragon and one to the tiger, both drawn server-side.',
      'High card wins, equal ranks tie.',
      'A tie pays 12x, the two sides pay 2x.',
      'Chips are entertainment only and never convert to money.'
    ]
  },
  limbo: {
    ar: [
      'اختر الحد الأدنى للمضاعف قبل كل جولة.',
      'المضاعف يُسحب على الخادم من بذرة عادلة.',
      'لو الرقم وصل حدك أو عدّاه تكسب الحد × الرهان، وإلا تخسر الرهان.',
      'الشرائح ترفيهية بلا قيمة نقدية ولا تُحوَّل لفلوس.'
    ],
    en: [
      'Name the multiplier bar before each round.',
      'The multiplier is drawn server-side from the provably-fair seed.',
      'If the number reaches your bar you win the bar times your stake; otherwise you lose the stake.',
      'Chips are entertainment only and never convert to money.'
    ]
  },
  coinFlip: {
    ar: [
      'اختر الوجه: صورة أو كتابة.',
      'تقدر تختار من جولة واحدة حتى 5 جولات متتالية بنفس الرهان.',
      'كل جولة صح تضاعف المضاعف، وأي جولة غلط تخسر الرهان.',
      'الجولة الواحدة تدفع 1.96×، والخمس جولات تدفع حتى 28.9×.'
    ],
    en: [
      'Call the side: heads or tails.',
      'Choose one flip up to a run of five on the same stake.',
      'Every correct flip multiplies the payout; one wrong flip loses the stake.',
      'A single flip pays 1.96x, a clean run of five pays up to 28.9x.'
    ]
  },
  andarBahar: {
    ar: [
      'يُكشف جوكر أولًا ويحدد ورقة المطابقة.',
      'الورق يُوزع بالتبادل بين أندار وباهار.',
      'الجانب الذي يستقبل أول ورقة بنفس رتبة الجوكر يفوز.',
      'الفائز يدفع 1.95× والجانب الآخر يخسر.'
    ],
    en: [
      'A joker is turned face up and sets the matching rank.',
      'Cards are dealt alternately to Andar and Bahar.',
      'The side that first receives a card of the joker rank wins.',
      'The winning side pays 1.95x; the other side loses.'
    ]
  },
  teenPatti: {
    ar: [
      'تلات ورقات لك وتلات للبنك.',
      'الترتيب من الأعلى: ثلاثة متشابهة، تسلسل لون واحد، تسلسل، لون واحد، زوج، أعلى ورقة.',
      'الأقوى يفوز ويدفع 1.95×، والتعادل يرجّع الرهان.',
      'كل جولة تُحسب على الخادم ببذرة عادلة.'
    ],
    en: [
      'Three cards for you and three for the house.',
      'Ranking, high to low: trail, pure sequence, sequence, colour, pair, high card.',
      'The stronger hand wins and pays 1.95x; a tie returns the stake.',
      'Every round is settled on the server from the provably-fair seed.'
    ]
  },
  scratch: {
    ar: [
      'بطاقة من 9 خانات، كل خانة رمز من خمسة.',
      'ثلاثة رموز متشابهة تدفع حسب الرمز: كرز 2×، ليمون 3×، جرس 5×، ألماسة 20×، سبعة 50×.',
      'لا يوجد ثلاثة متشابهة يعني خسارة الرهان.',
      'الرموز تُولد على الخادم قبل الكشف.'
    ],
    en: [
      'A nine-square card, each square one of five symbols.',
      'Three of a kind pays by symbol: cherry 2x, lemon 3x, bell 5x, diamond 20x, seven 50x.',
      'No three of a kind loses the stake.',
      'The symbols are generated on the server before the reveal.'
    ]
  },
  color: {
    ar: [
      'يطلع رقم من 0 إلى 9.',
      'أحمر: 1 و3 و7 و9 ويدفع 2.4×. أخضر: 2 و4 و6 و8 ويدفع 2.4×. بنفسجي: 0 و5 ويدفع 4.7×.',
      'تقدر تراهن على رقم واحد بعينه ويدفع 9.5×.',
      'الرقم يُسحب من بذرة الخادم، وتقدر تراجع كل جولة.'
    ],
    en: [
      'A number from 0 to 9 is drawn.',
      'Red covers 1, 3, 7 and 9 and pays 2.4x. Green covers 2, 4, 6 and 8 and pays 2.4x. Violet covers 0 and 5 and pays 4.7x.',
      'You can also back an exact number, which pays 9.5x.',
      'The number comes from the server seed and every round can be reviewed.'
    ]
  },
  aviator: {
    ar: [
      'الطيارة تقلع والمضاعف بيزيد مع الارتفاع.',
      'حدد الارتفاع اللي هتقفز عنده قبل الإقلاع.',
      'لو الطيارة طارت قبله تخسر الرهان، ولو وصلته تاخد الرهان × المضاعف.',
      'نقطة الطيران تُحسب على الخادم قبل الجولة.'
    ],
    en: [
      'The plane takes off and the multiplier climbs with it.',
      'Name the height you jump at before take-off.',
      'If the plane flies away first the stake is lost; if it reaches your height you win stake × multiplier.',
      'The flight point is computed on the server before the round starts.'
    ]
  },
  dice: {
    ar: [
      'حجران من 1 إلى 6.',
      'تراهن على مجموع أعلى من رقم أو أقل منه، أو على رقم بعينه.',
      'المضاعف يُحسب من الاحتمال الحقيقي بحد أدنى للربح 2%.',
      'كل رمية تُسجَّل ببصمة البذرة.'
    ],
    en: [
      'Two dice from 1 to 6.',
      'Back a total over or under a number, or an exact total.',
      'The multiplier comes from the true probability with a 2% house edge.',
      'Every roll is stored with its seed hash.'
    ]
  },
  puzzle: {
    ar: [
      'رتّب المربعات المرقّمة 1–15 في مكانها.',
      'اسحب المربع المجاور للفراغ لتحريكه.',
      'عدد الحركات والوقت يحددان النتيجة.',
      'اللوحة قابلة للحل دائمًا (تُولَّد بحركات عشوائية من الحل).'
    ],
    en: [
      'Arrange numbered tiles 1–15 in order.',
      'Slide a tile adjacent to the empty space.',
      'Moves and time determine the score.',
      'The board is always solvable (shuffled from the solved state).'
    ]
  }
} as const;

type RuleKey = keyof typeof RULES;

function entry(
  slug: string,
  category: GameCategory,
  mode: 'casino' | 'skill',
  icon: string,
  accent: string,
  titleAr: string,
  titleEn: string,
  taglineAr: string,
  taglineEn: string,
  rtp: string,
  ruleKey: RuleKey,
  extra: Partial<GameEntry> = {}
): GameEntry {
  return {
    slug,
    category,
    mode,
    icon,
    accent,
    titleAr,
    titleEn,
    taglineAr,
    taglineEn,
    rtp,
    demo: true,
    rulesAr: [...RULES[ruleKey].ar],
    rulesEn: [...RULES[ruleKey].en],
    tutorialAr: [...RULES[ruleKey].ar],
    tutorialEn: [...RULES[ruleKey].en],
    ...extra
  };
}

export const GAMES: GameEntry[] = [
  /* ── Classic casino ─────────────────────────────────────────────── */
  entry('slots', 'classic', 'casino', '🎰', 'from-fuchsia-500/30 via-violet-500/20 to-indigo-500/10', 'ماكينة الحظ', 'Lucky Reels', '3 بكرات، 6 رموز، حتى 60×', '3 reels, 6 symbols, up to 60x', '95%', 'slots', { casinoKind: 'SLOTS' }),
  entry('olympus', 'classic', 'casino', '⚡', 'from-sky-400/30 via-indigo-500/20 to-amber-500/10', 'أوليمبوس', 'Olympus Thunder', 'آلهة وصواعق — 6×5 وحتى 100×', 'Gods and thunder, 6x5, orbs up to 100x', '95%', 'olympus', { casinoKind: 'OLYMPUS' }),
  entry('crystal', 'classic', 'casino', '💠', 'from-cyan-400/30 via-fuchsia-500/20 to-violet-500/10', 'كريستالا', 'Crystal Cascade', 'تجمعات جواهر وانهيارات 7×7', '7x7 gem clusters and cascades', '95%', 'crystal', { casinoKind: 'CRYSTAL' }),
  entry('european-roulette', 'classic', 'casino', '🎡', 'from-ruby-500/30 via-orange-500/20 to-amber-500/10', 'الروليت الأوروبي', 'European Roulette', '37 رقمًا، رهانات داخلية وخارجية', '37 numbers, inside & outside bets', '97.3%', 'roulette', { casinoKind: 'ROULETTE' }),
  entry('american-roulette', 'classic', 'casino', '🎯', 'from-red-500/30 via-rose-500/20 to-orange-500/10', 'الروليت الأمريكي', 'American Roulette', 'صفران — 38 خانة', 'Double zero — 38 pockets', '94.7%', 'americanRoulette', { casinoKind: 'AMERICAN_ROULETTE' }),
  entry('blackjack', 'classic', 'casino', '🃏', 'from-gold-500/30 via-amber-500/20 to-yellow-500/10', 'بلاك جاك', 'Blackjack', 'اقترب من 21 دون أن تتجاوزها', 'Get close to 21 without busting', '99.5%', 'blackjack', { casinoKind: 'BLACKJACK' }),
  entry('baccarat', 'classic', 'casino', '👑', 'from-amber-500/30 via-yellow-500/20 to-lime-500/10', 'باكارات', 'Baccarat', 'اللاعب أو البنك — الأقرب إلى 9', 'Player or banker — closest to 9', '98.9%', 'baccarat', { casinoKind: 'BACCARAT' }),
  entry('texas-holdem', 'classic', 'casino', '♠️', 'from-emerald-500/30 via-green-500/20 to-teal-500/10', 'تكساس هولدم', "Texas Hold'em", 'مبارزة رأس برأس ضد البنك', 'Heads-up duel against the house', '97.5%', 'texasHoldem', { casinoKind: 'TEXAS_HOLDEM' }),
  entry('sic-bo', 'classic', 'casino', '🎲', 'from-cyan-500/30 via-sky-500/20 to-blue-500/10', 'سيك بو', 'Sic Bo', 'ثلاثة أحجار — كبير وصغير ومجموع', 'Three dice — big, small and totals', '97.2%', 'sicBo', { casinoKind: 'SICBO' }),
  entry('keno', 'classic', 'casino', '🔢', 'from-indigo-500/30 via-blue-500/20 to-violet-500/10', 'كينو', 'Keno', 'اختر حتى 10 أرقام من 80', 'Pick up to 10 numbers from 80', '94%', 'keno', { casinoKind: 'KENO' }),

  /* ── Modern originals ───────────────────────────────────────────── */
  entry('crash', 'modern', 'casino', '🚀', 'from-sapphire-500/30 via-blue-500/20 to-indigo-500/10', 'كراش', 'Crash', 'المضاعف يطير — اسحب قبل الانفجار', 'The multiplier flies — cash out in time', '99%', 'crash', { casinoKind: 'CRASH' }),
  entry('plinko', 'modern', 'casino', '🔻', 'from-violet-500/30 via-fuchsia-500/20 to-pink-500/10', 'بلينكو', 'Plinko', '8 / 12 / 16 صفًا — حتى 150×', '8 / 12 / 16 rows — up to 150x', '95%', 'plinko', { casinoKind: 'PLINKO' }),
  entry('mines', 'modern', 'casino', '💣', 'from-lime-500/30 via-emerald-500/20 to-teal-500/10', 'الألغام', 'Mines', '5×5 — كل مربع آمن يرفع المضاعف', '5×5 — every safe tile raises the multiplier', '97%', 'mines', { casinoKind: 'MINES' }),
  entry('lucky-wheel', 'modern', 'casino', '🎡', 'from-amber-500/30 via-orange-500/20 to-red-500/10', 'عجلة الحظ', 'Lucky Wheel', '54 قطاعًا حتى 50×', '54 segments up to 50x', '96%', 'wheel', { casinoKind: 'WHEEL' }),
  entry('dice-arena', 'modern', 'casino', '⚔️', 'from-rose-500/30 via-pink-500/20 to-fuchsia-500/10', 'ساحة النرد', 'Dice Arena', 'حجران لك وحجران للبنك', 'Two dice each — highest total wins', '97%', 'diceArena', { casinoKind: 'DICE_ARENA' }),
  entry('dragon-tiger', 'modern', 'casino', '🐉', 'from-red-500/30 via-rose-500/20 to-amber-500/10', 'التنين والنمر', 'Dragon Tiger', 'ورقة لكل جانب — الأعلى يفوز', 'One card each, high card wins', '96.7%', 'dragonTiger', { casinoKind: 'DRAGON_TIGER' }),
  entry('limbo', 'modern', 'casino', '📈', 'from-sky-500/30 via-cyan-500/20 to-emerald-500/10', 'ليمبو', 'Limbo', 'حدد المضاعف — الرقم لازم يوصله', 'Name the multiplier the number must reach', '99%', 'limbo', { casinoKind: 'LIMBO' }),
  entry('number-challenge', 'modern', 'casino', '🔟', 'from-teal-500/30 via-cyan-500/20 to-sky-500/10', 'تحدي الأرقام', 'Number Challenge', 'خاصيتان معًا بمضاعف 4×', 'Two properties combined for 4x', '97.3%', 'numberChallenge', { casinoKind: 'NUMBER_CHALLENGE' }),

  /* ── Arcade: the games that were not on the platform before ─────── */
  entry('coin-flip', 'modern', 'casino', '🪙', 'from-amber-400/30 via-yellow-500/20 to-orange-500/10', 'قلب العملة', 'Coin Flip', 'صورة أو كتابة — حتى 5 جولات متتالية', 'Heads or tails, up to five in a row', '98%', 'coinFlip', { casinoKind: 'COIN_FLIP' }),
  entry('andar-bahar', 'classic', 'casino', '🃏', 'from-rose-500/30 via-red-500/20 to-amber-500/10', 'أندار باهار', 'Andar Bahar', 'جوكر وورق متبادل بين جانبين', 'A joker and cards dealt two ways', '97%', 'andarBahar', { casinoKind: 'ANDAR_BAHAR' }),
  entry('teen-patti', 'classic', 'casino', '👑', 'from-fuchsia-500/30 via-rose-500/20 to-amber-500/10', 'تين باتي', 'Teen Patti', 'تلات ورقات — أقوى يد تفوز', 'Three cards, strongest hand wins', '96%', 'teenPatti', { casinoKind: 'TEEN_PATTI' }),
  entry('scratch-cards', 'modern', 'casino', '🎟️', 'from-lime-400/30 via-emerald-500/20 to-teal-500/10', 'كروت الخدش', 'Scratch Cards', '9 خانات وخط فوز — حتى 120×', 'Nine squares, one win line, up to 120x', '95.5%', 'scratch', { casinoKind: 'SCRATCH' }),
  entry('color-prediction', 'modern', 'casino', '🎨', 'from-violet-500/30 via-fuchsia-500/20 to-rose-500/10', 'توقع اللون', 'Colour Prediction', 'أحمر وأخضر وبنفسجي من 0 إلى 9', 'Red, green or violet from 0 to 9', '95%', 'color', { casinoKind: 'COLOR_PREDICTION' }),
  entry('aviator', 'modern', 'casino', '✈️', 'from-sky-400/30 via-blue-500/20 to-indigo-500/10', 'أفياتور', 'Aviator', 'الطيارة بتطير — اقفز قبل ما تطير', 'The plane climbs, jump before it flies', '96.5%', 'aviator', { casinoKind: 'AVIATOR' }),
  entry('dice', 'modern', 'casino', '🎲', 'from-cyan-400/30 via-sky-500/20 to-blue-500/10', 'النرد', 'Dice', 'فوق أو تحت — باحتمال حقيقي', 'Over or under on a true probability', '98%', 'dice', { casinoKind: 'DICE' }),

  /* ── Skill games ────────────────────────────────────────────────── */
  entry('chess', 'skill', 'skill', '♞', 'from-stone-400/30 via-amber-200/20 to-stone-600/10', 'شطرنج', 'Chess', 'محرك محلي — قواعد كاملة', 'Local engine — full rules', 'skill', 'chess'),
  entry('checkers', 'skill', 'skill', '⚫', 'from-red-500/30 via-stone-500/20 to-neutral-600/10', 'داما', 'Checkers', 'أخذ إلزامي وملكات', 'Mandatory captures and kings', 'skill', 'checkers'),
  entry('dominoes', 'skill', 'skill', '🁫', 'from-slate-400/30 via-zinc-500/20 to-stone-700/10', 'دومينو', 'Dominoes', 'مزدوج-ستة ضد المحرك', 'Double-six against the engine', 'skill', 'dominoes'),
  entry('sudoku', 'skill', 'skill', '🧩', 'from-blue-500/30 via-indigo-500/20 to-violet-500/10', 'سودوكو', 'Sudoku', 'لوحة تُولَّد وتُتحقق على الخادم', 'Server-generated and server-verified', 'skill', 'sudoku'),
  entry('trivia', 'skill', 'skill', '❓', 'from-amber-500/30 via-yellow-500/20 to-orange-500/10', 'معلومات عامة', 'Trivia', '10 أسئلة — الإجابة على الخادم', '10 questions — answers on the server', 'skill', 'trivia'),
  entry('memory-match', 'skill', 'skill', '🃏', 'from-purple-500/30 via-fuchsia-500/20 to-pink-500/10', 'مطابقة الذاكرة', 'Memory Match', 'طابق كل الأزواج بأقل محاولات', 'Match every pair in fewest moves', 'skill', 'memory'),
  entry('reaction-challenge', 'skill', 'skill', '⚡', 'from-yellow-400/30 via-amber-500/20 to-orange-500/10', 'تحدي السرعة', 'Reaction Challenge', '5 محاولات — المتوسط', '5 attempts — average', 'skill', 'reaction'),
  entry('puzzle-quest', 'skill', 'skill', '🧭', 'from-emerald-500/30 via-teal-500/20 to-cyan-500/10', 'رحلة الألغاز', 'Puzzle Quest', 'رتّب 15 مربعًا', 'Slide the 15 tiles into order', 'skill', 'puzzle')
];

export const GAME_BY_SLUG = new Map(GAMES.map((g) => [g.slug, g]));

export function gamesByCategory(category: GameCategory): GameEntry[] {
  return GAMES.filter((g) => g.category === category);
}

export function casinoGames(): GameEntry[] {
  return GAMES.filter((g) => g.mode === 'casino');
}

export function skillGames(): GameEntry[] {
  return GAMES.filter((g) => g.mode === 'skill');
}

export function findGame(slug: string): GameEntry | undefined {
  return GAME_BY_SLUG.get(slug);
}
