import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';

/**
 * The arcade catalogue lives in code and is written to the database on first
 * use. Every row is a real, playable canvas game: the browser plays it, the
 * server replays the input log and pays the points.
 *
 * Writing from code means a fresh deploy has the whole catalogue without
 * anyone running a seed script against production.
 */

export type CatalogGame = {
  slug: string;
  titleAr: string;
  titleEn: string;
  description: string;
  icon: string;
  pointsReward: number;
  config: Prisma.InputJsonObject;
};

export const ARCADE_CATALOG: CatalogGame[] = [
  {
    slug: 'gold-blocks',
    titleAr: 'مكعبات الذهب',
    titleEn: 'Gold Blocks',
    description: 'مكعبات تسقط — رتّبها وامسح الصفوف. كل ما تمسح أكثر، النقاط تزيد والسرعة تعلّى.',
    icon: '🧱',
    pointsReward: 25,
    config: {
      engine: 'blocks',
      maxScore: 1000,
      accent: 'rgba(120,180,255,0.5)',
      hintAr: '◀ ▶ للحركة · ▲ للتدوير · ▼ للنزول السريع · الزر الذهبي للتدوير',
      hintEn: '◀ ▶ move · ▲ rotate · ▼ soft drop · the gold button rotates'
    }
  },
  {
    slug: '2048-gold',
    titleAr: '٢٠٤٨ الذهبية',
    titleEn: '2048 Gold',
    description: 'حرّك البلاطات وادمج المتشابه — كل دمج بيزيد مجموعك. اللعبة تخلص لما مفيش حركة.',
    icon: '🔢',
    pointsReward: 25,
    config: {
      engine: 'merge',
      maxScore: 3000,
      accent: 'rgba(232,182,76,0.5)',
      hintAr: 'اسحب بإصبعك أو استخدم الأسهم · أو استخدم الأزرار تحت',
      hintEn: 'Swipe, use the arrow keys, or the pad under the board'
    }
  },
  {
    slug: 'gold-flight',
    titleAr: 'الطيران الذهبي',
    titleEn: 'Gold Flight',
    description: 'طير بين البوابات الذهبية — كل ضغطة ترفعك، وأي ارتطام ينهي الجولة.',
    icon: '🦅',
    pointsReward: 20,
    config: {
      engine: 'flight',
      maxScore: 1000,
      accent: 'rgba(255,214,120,0.5)',
      hintAr: 'اضغط على الشاشة أو المسافة للطيران',
      hintEn: 'Tap the screen or press space to flap'
    }
  },
  {
    slug: 'gold-tiles',
    titleAr: 'بيانو الذهب',
    titleEn: 'Gold Tiles',
    description: 'بلاطات بتنزل — دوس على المسار في اللحظة اللي تعدّي فيها الخط الذهبي. تلات أخطاء وتخلص.',
    icon: '🎹',
    pointsReward: 20,
    config: {
      engine: 'tiles',
      maxScore: 600,
      accent: 'rgba(167,139,250,0.5)',
      hintAr: 'دوس على المسار اللي فيه البلاطة وقت ما تعدّي الخط الذهبي',
      hintEn: 'Tap the lane as the tile crosses the gold line'
    }
  },
  {
    slug: 'gold-mole',
    titleAr: 'اضرب الخلد',
    titleEn: 'Gold Mole',
    description: 'تسع خرم وخلد بيطلع وينزل — دوس عليه قبل ما يختفي. القنابل بتاخد قلب.',
    icon: '🔨',
    pointsReward: 20,
    config: {
      engine: 'moles',
      maxScore: 400,
      accent: 'rgba(255,200,120,0.5)',
      hintAr: 'دوس على الخلد قبل ما ينزل · متلمسش القنبلة',
      hintEn: 'Tap the mole before it ducks · do not hit the bomb'
    }
  },
  {
    slug: 'gold-aim',
    titleAr: 'تدريب التصويب',
    titleEn: 'Gold Aim',
    description: 'أهداف بتظهر لثانية — صوّب ودوس بسرعة. الدقة والسرعة بيزودوا النتيجة.',
    icon: '🎯',
    pointsReward: 20,
    config: {
      engine: 'aim',
      maxScore: 900,
      accent: 'rgba(127,209,224,0.5)',
      hintAr: 'دوس جوه الدايرة قبل ما تختفي',
      hintEn: 'Tap inside the ring before it fades'
    }
  },
  {
    slug: 'balloon-burst',
    titleAr: 'فرقعة البالونات',
    titleEn: 'Balloon Burst',
    description: 'بالونات بتطلع لفوق — فرقعها كلها. البالون الأحمر قنبلة، تلاتة ويخلص الدور.',
    icon: '🎈',
    pointsReward: 20,
    config: {
      engine: 'balloons',
      maxScore: 400,
      accent: 'rgba(255,140,180,0.45)',
      hintAr: 'دوس على البالونات · سيب الأحمر',
      hintEn: 'Tap the balloons · leave the red ones'
    }
  },
  {
    slug: 'gold-darts',
    titleAr: 'السهام الذهبية',
    titleEn: 'Gold Darts',
    description: 'علامة بتتحرك على اللوحة — دوس تلات مرات. النص ٦٠، الحلقة الداخلية ٣٠.',
    icon: '🎯',
    pointsReward: 20,
    config: {
      engine: 'darts',
      maxScore: 180,
      accent: 'rgba(232,182,76,0.55)',
      hintAr: 'دوس لما العلامة تبقى في النص',
      hintEn: 'Tap when the crosshair is on the bull'
    }
  },
  {
    slug: 'gold-hoops',
    titleAr: 'السلة الذهبية',
    titleEn: 'Gold Hoops',
    description: 'تمنية رميات: أول دوسة للزاوية، التانية للقوة. الرمية النظيفة بتدفع ٣.',
    icon: '🏀',
    pointsReward: 25,
    config: {
      engine: 'hoops',
      maxScore: 24,
      accent: 'rgba(255,170,90,0.5)',
      hintAr: 'دوسة للزاوية · دوسة للقوة · شوف الكرة فين بتروح',
      hintEn: 'One tap for angle · one for power'
    }
  },
  {
    slug: 'gold-pong',
    titleAr: 'بونج الذهبي',
    titleEn: 'Gold Pong',
    description: 'مضرب وكرة والبيت قدامك — أول واحد يوصل ٥ نقاط يكسب. كل نقطة بـ ٢٠.',
    icon: '🏓',
    pointsReward: 20,
    config: {
      engine: 'pong',
      maxScore: 200,
      accent: 'rgba(232,182,76,0.45)',
      hintAr: 'حرّك المضرب بإصبعك أو بالأسهم',
      hintEn: 'Move the paddle with your finger or the arrow keys'
    }
  },
  {
    slug: 'tic-tac-toe',
    titleAr: 'إكس أو',
    titleEn: 'Tic Tac Toe',
    description: 'تلاتة في صف ضد البيت — الفوز بـ ٣٠٠ والتعادل بـ ١٢٠.',
    icon: '❌',
    pointsReward: 15,
    config: {
      engine: 'tictactoe',
      maxScore: 300,
      accent: 'rgba(167,139,250,0.45)',
      hintAr: 'دوس على مربع فاضي — انت X والبيت O',
      hintEn: 'Tap an empty square — you are X, the house is O'
    }
  },
  {
    slug: 'four-in-a-row',
    titleAr: 'أربعة في صف',
    titleEn: 'Four in a Row',
    description: 'وقّع قرص في عمود ووصّل أربعة قبل البيت — الفوز بـ ٥٠٠.',
    icon: '🔴',
    pointsReward: 25,
    config: {
      engine: 'connect4',
      maxScore: 500,
      accent: 'rgba(127,209,224,0.5)',
      hintAr: 'دوس على العمود اللي عايز تنزل فيه',
      hintEn: 'Tap the column you want to drop into'
    }
  },
  {
    slug: 'gold-mines',
    titleAr: 'حقل الألغام',
    titleEn: 'Gold Mines',
    description: '٩×٩ وعشرة ألغام — افتح المربعات الآمنة وعلّم على الألغام. كسب المجموعة بـ ٢٠٠ زيادة.',
    icon: '💣',
    pointsReward: 25,
    config: {
      engine: 'minesweeper',
      maxScore: 900,
      accent: 'rgba(120,255,180,0.45)',
      hintAr: 'دوس تفتح · زرار العلم فوق يمين للتعليم',
      hintEn: 'Tap to open · the flag button top-right marks mines'
    }
  },
  {
    slug: 'gold-penalty',
    titleAr: 'ركلات الترجيح',
    titleEn: 'Gold Penalty',
    description: 'خمس تسديدات وحارس — صوّب جوه المرمى بعيد عن إيده. كل هدف بـ ١٠٠.',
    icon: '⚽',
    pointsReward: 25,
    config: {
      engine: 'penalty',
      maxScore: 500,
      accent: 'rgba(74,222,128,0.45)',
      hintAr: 'دوس جوه المرمى بعيد عن الحارس',
      hintEn: 'Tap inside the goal, away from the keeper'
    }
  },
  {
    slug: 'gold-catch',
    titleAr: 'جمع الذهب',
    titleEn: 'Gold Catch',
    description: 'سلة تحت، وذهب وقنابل بتنزل — لمّ الذهب وابعد عن القنابل. تلات قنابل وتخلص.',
    icon: '🧺',
    pointsReward: 20,
    config: {
      engine: 'catch',
      maxScore: 600,
      accent: 'rgba(232,182,76,0.5)',
      hintAr: 'حرّك السلة بإصبعك أو بالأزرار تحت',
      hintEn: 'Move the basket with your finger or the pad'
    }
  },
  {
    slug: 'math-sprint',
    titleAr: 'سباق الحساب',
    titleEn: 'Math Sprint',
    description: 'اتناشر مسألة حساب وأربع إجابات لكل واحدة — السرعة بتزود النقاط.',
    icon: '➗',
    pointsReward: 20,
    config: {
      engine: 'math',
      maxScore: 300,
      accent: 'rgba(127,209,224,0.5)',
      hintAr: 'دوس على الإجابة الصح قبل ما الوقت يخلص',
      hintEn: 'Tap the right answer before the clock runs out'
    }
  },
  {
    slug: 'colour-match',
    titleAr: 'طابق اللون',
    titleEn: 'Colour Match',
    description: 'الكلمة واللون مختلفين — دوس على لون الحبر مش الكلمة. خمسة عشر جولة.',
    icon: '🎨',
    pointsReward: 20,
    config: {
      engine: 'colour',
      maxScore: 300,
      accent: 'rgba(200,160,255,0.45)',
      hintAr: 'دوس على اللون اللي الكلمة مكتوبة بيه',
      hintEn: 'Tap the colour the word is written in'
    }
  },
  {
    slug: 'gold-memory',
    titleAr: 'ذاكرة الذهب',
    titleEn: 'Gold Memory',
    description: 'اقلب البطاقات وطابق كل زوجين — المحاولات والوقت بيحددوا النقاط.',
    icon: '🃏',
    pointsReward: 15,
    config: { pairs: 8 }
  },
  {
    slug: 'gold-reflex',
    titleAr: 'سرعة الاستجابة',
    titleEn: 'Reflex Gold',
    description: 'استنى اللون الذهبي ودوس بأسرع ما يمكن — خمس محاولات والمتوسط هو النتيجة.',
    icon: '⚡',
    pointsReward: 15,
    config: { rounds: 5 }
  },
  {
    slug: 'quiz-pack-2',
    titleAr: 'تحدي المعلومات ٢',
    titleEn: 'Quiz Pack 2',
    description: 'باقة أسئلة جديدة — جغرافيا وعلوم وتاريخ — كل إجابة صحيحة بعشر نقاط.',
    icon: '🧠',
    pointsReward: 20,
    config: {
      timeLimitSec: 120,
      questions: [
        { q: 'ما أطول جبل في العالم ارتفاعًا؟', options: ['كليمنجارو', 'إيفرست', 'كي٢', 'مونت بلان'], answer: 1 },
        { q: 'كم عدد أضلاع المسدس؟', options: ['5', '6', '7', '8'], answer: 1 },
        { q: 'ما العنصر الكيميائي رمزه Fe؟', options: ['الفضة', 'الحديد', 'النحاس', 'الزنك'], answer: 1 },
        { q: 'في أي قارة تقع مصر؟', options: ['آسيا', 'أوروبا', 'أفريقيا', 'أمريكا الجنوبية'], answer: 2 },
        { q: 'ما أكبر دولة في العالم مساحة؟', options: ['الصين', 'كندا', 'أمريكا', 'روسيا'], answer: 3 },
        { q: 'كم عدد لاعبي فريق كرة القدم في الملعب؟', options: ['9', '10', '11', '12'], answer: 2 },
        { q: 'ما الكوكب المعروف بالكوكب الأحمر؟', options: ['الزهرة', 'المريخ', 'المشتري', 'عطارد'], answer: 1 },
        { q: 'من رسم لوحة الموناليزا؟', options: ['بيكاسو', 'مايكل أنجلو', 'دافنشي', 'فان جوخ'], answer: 2 },
        { q: 'كم دقيقة في ساعتين ونصف؟', options: ['120', '150', '180', '210'], answer: 1 },
        { q: 'ما العملة المستخدمة في مصر؟', options: ['الريال', 'الجنيه', 'الدرهم', 'الدينار'], answer: 1 },
        { q: 'ما الجهاز الذي يضخ الدم في الجسم؟', options: ['الكبد', 'القلب', 'الرئة', 'الكلى'], answer: 1 },
        { q: 'ما أكبر مدينة في العالم عددًا للسكان؟', options: ['طوكيو', 'القاهرة', 'دلهي', 'شنغهاي'], answer: 0 }
      ]
    }
  },
  {
    slug: 'trivia-pack-2',
    titleAr: 'معلومات سريعة ٢',
    titleEn: 'Trivia Pack 2',
    description: 'عشر أسئلة سريعة جديدة — كل إجابة صح بعشر نقاط.',
    icon: '❓',
    pointsReward: 20,
    config: {
      timeLimitSec: 90,
      questions: [
        { q: 'ما عاصمة فرنسا؟', options: ['روما', 'باريس', 'مدريد', 'برلين'], answer: 1 },
        { q: 'كم عدد ألوان قوس قزح؟', options: ['5', '6', '7', '8'], answer: 2 },
        { q: 'ما أسرع حيوان بري؟', options: ['الأسد', 'الفهد', 'الحصان', 'الغزال'], answer: 1 },
        { q: 'ما أكبر عضو في جسم الإنسان؟', options: ['الجلد', 'الكبد', 'الدماغ', 'الرئة'], answer: 0 },
        { q: 'ما الغاز الذي نتنفسه لنعيش؟', options: ['النيتروجين', 'الأكسجين', 'الهيليوم', 'الميثان'], answer: 1 },
        { q: 'كم ثانية في الدقيقة؟', options: ['30', '45', '60', '100'], answer: 2 },
        { q: 'ما أكبر صحراء حارة في العالم؟', options: ['الصحراء الكبرى', 'الربع الخالي', 'غوبي', 'كالاهاري'], answer: 0 },
        { q: 'من كتب مسرحية روميو وجولييت؟', options: ['شكسبير', 'تولستوي', 'ديكنز', 'جوته'], answer: 0 },
        { q: 'ما اللون الناتج من خلط الأزرق والأصفر؟', options: ['الأحمر', 'الأخضر', 'البنفسجي', 'البرتقالي'], answer: 1 },
        { q: 'كم عدد أيام شهر فبراير في السنة العادية؟', options: ['28', '29', '30', '31'], answer: 0 }
      ]
    }
  },
  {
    slug: 'gold-sudoku',
    titleAr: 'سودوكو الذهبية',
    titleEn: 'Gold Sudoku',
    description: 'شبكة جديدة كل جولة — دوس مربع وبعدين الرقم. تلات أخطاء وتخلص، والحل بيجيب نقاط أكتر.',
    icon: '🧩',
    pointsReward: 30,
    config: {
      engine: 'sudoku',
      maxScore: 1000,
      accent: 'rgba(120,150,255,0.45)',
      hintAr: 'اختار مربع فاضي من الشبكة وبعدين دوس على الرقم تحت',
      hintEn: 'Pick an empty square, then tap a digit below'
    }
  },
  {
    slug: 'gold-dodge',
    titleAr: 'تفادي النيازك',
    titleEn: 'Gold Dodge',
    description: 'حرّك المركبة بإصبعك وخلّي الصخور تعدّي — كل صخرة بتعدي بخمس نقاط، وتلات خبطات وتخلص.',
    icon: '🛸',
    pointsReward: 25,
    config: {
      engine: 'dodge',
      maxScore: 600,
      accent: 'rgba(120,180,255,0.5)',
      hintAr: 'حرّك بإصبعك يمين وشمال — متخليش صخرة تخبطك',
      hintEn: 'Slide your finger left and right — do not let a rock hit you'
    }
  },
  {
    slug: 'gold-odd',
    titleAr: 'اللي مختلف',
    titleEn: 'Odd One Out',
    description: 'شبكة فيها شكل واحد مش زي الباقي — دوس عليه قبل ما الوقت يخلص. ١٢ شبكة.',
    icon: '🔍',
    pointsReward: 20,
    config: {
      engine: 'odd',
      maxScore: 400,
      accent: 'rgba(167,139,250,0.5)',
      hintAr: 'بص على النقطة الصغيرة في كل شكل — واحد بس مكانها مختلف',
      hintEn: 'Look at the small dot on each tile — one of them sits in the other corner'
    }
  },
  {
    slug: 'gold-lights',
    titleAr: 'إطفاء الأنوار',
    titleEn: 'Lights Out',
    description: 'كل دوسة بتقلب النور واللي حواليه — طفّي الشبكة كلها قبل ما الـ٢٤ دوسة تخلص.',
    icon: '💡',
    pointsReward: 25,
    config: {
      engine: 'lights',
      maxScore: 400,
      accent: 'rgba(255,214,120,0.5)',
      hintAr: 'دوس على المربع عشان تقلب النور — الهدف كله مطفي',
      hintEn: 'Tap a square to flip it and its neighbours — put every light out'
    }
  },
  {
    slug: 'gold-sequence',
    titleAr: 'تسلسل الذهب',
    titleEn: 'Gold Sequence',
    description: 'أربع خانات بتنور بترتيب — كرر الترتيب. كل مستوى بيزود خطوة، وأي غلطة بتنهي الجولة.',
    icon: '🔮',
    pointsReward: 25,
    config: {
      engine: 'sequence',
      maxScore: 600,
      accent: 'rgba(167,139,250,0.5)',
      hintAr: 'بص على الترتيب وبعدين دوس على نفس الخانات',
      hintEn: 'Watch the order, then tap the same pads'
    }
  },
  {
    slug: 'gold-sprint',
    titleAr: 'سباق الأرقام',
    titleEn: 'Number Sprint',
    description: '٢٥ رقم مبعترين في الشبكة — دوس عليهم من ١ لـ٢٥ بالترتيب قبل ما الـ٤٥ ثانية تخلص.',
    icon: '🔢',
    pointsReward: 25,
    config: {
      engine: 'sprint',
      maxScore: 600,
      accent: 'rgba(127,209,224,0.5)',
      hintAr: 'دوس على الأرقام بالترتيب من ١ — الغلط بياخد ثانية',
      hintEn: 'Tap the numbers in order from 1 — a wrong tap costs a second'
    }
  },
  {
    slug: 'gold-slide',
    titleAr: 'البلاطات الذكية',
    titleEn: 'Gold Slide',
    description: 'لعبة الـ١٥ الشهيرة — حرّك البلاطة اللي جنب الفراغ ورتّب الأرقام. ١٢٠ حركة.',
    icon: '🧩',
    pointsReward: 25,
    config: {
      engine: 'slide',
      maxScore: 400,
      accent: 'rgba(120,180,255,0.5)',
      hintAr: 'دوس على بلاطة جنب الفراغ عشان تزحلقها',
      hintEn: 'Tap a tile next to the gap to slide it'
    }
  },
  {
    slug: 'gold-timing',
    titleAr: 'توقيت الذهب',
    titleEn: 'Gold Timing',
    description: 'العلامة بتتحرك يمين وشمال — دوس وهي جوه المنطقة الذهبية. ٨ محاولات والدقة هي النقاط.',
    icon: '⏱️',
    pointsReward: 20,
    config: {
      engine: 'timing',
      maxScore: 400,
      accent: 'rgba(255,214,120,0.5)',
      hintAr: 'دوس والعلامة في نص المنطقة الذهبية',
      hintEn: 'Tap while the marker is inside the gold zone'
    }
  },
  {
    slug: 'gold-pairs',
    titleAr: 'أزواج الذهب',
    titleEn: 'Gold Pairs',
    description: 'عشرين كارت مقلوب — اقلب اتنين وطابق كل زوج. أربعين قلب والشبكة لازم تخلص.',
    icon: '🎴',
    pointsReward: 20,
    config: {
      engine: 'pairs',
      maxScore: 400,
      accent: 'rgba(232,182,76,0.55)',
      hintAr: 'اقلب كرتين — لو نفس الرقم بيفضلوا مكشوفين',
      hintEn: 'Flip two cards — a matching pair stays face up'
    }
  },
  {
    slug: 'gold-words',
    titleAr: 'كلمات الذهب',
    titleEn: 'Gold Words',
    description: 'حروف الكلمة مبعترة — دوس عليها بالترتيب عشان تكوّن الكلمة. تلات غلطات وتخلص.',
    icon: '🔤',
    pointsReward: 25,
    config: {
      engine: 'words',
      maxScore: 500,
      accent: 'rgba(167,139,250,0.5)',
      hintAr: 'دوس على الحروف بالترتيب · تقدر ترجع حرف بالضغط على مكانه',
      hintEn: 'Tap the letters in order · tap a filled slot to take a letter back'
    }
  },
  {
    slug: 'gold-numline',
    titleAr: 'خط الأرقام',
    titleEn: 'Number Line',
    description: 'رقم بيظهر وخط من ٠ لـ١٠٠ — دوس في مكانه الصح. الدقة هي النقاط.',
    icon: '📏',
    pointsReward: 20,
    config: {
      engine: 'numline',
      maxScore: 300,
      accent: 'rgba(127,209,224,0.5)',
      hintAr: 'قدّر مكان الرقم على الخط ودوس عليه',
      hintEn: 'Judge where the number sits on the line and tap it'
    }
  },
  {
    slug: 'gold-count',
    titleAr: 'عد النقط',
    titleEn: 'Gold Count',
    description: 'نقط بتنور لحظة وتختفي — اختار عددها الصح من أربع إجابات. عشر لوحات.',
    icon: '🔵',
    pointsReward: 20,
    config: {
      engine: 'count',
      maxScore: 300,
      accent: 'rgba(255,140,180,0.45)',
      hintAr: 'بص على النقط بسرعة قبل ما تختفي وبعدين اختار العدد',
      hintEn: 'Count the dots before they vanish, then pick the number'
    }
  }
];

let ready: Promise<void> | null = null;

/** Write the catalogue once per process. Failures never break the page. */
export function ensureGames(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      for (const g of ARCADE_CATALOG) {
        try {
          await prisma.game.upsert({
            where: { slug: g.slug },
            update: {
              titleAr: g.titleAr,
              titleEn: g.titleEn,
              description: g.description,
              icon: g.icon,
              pointsReward: g.pointsReward,
              config: g.config,
              type: 'ARCADE',
              active: true
            },
            create: {
              slug: g.slug,
              titleAr: g.titleAr,
              titleEn: g.titleEn,
              description: g.description,
              type: 'ARCADE',
              icon: g.icon,
              pointsReward: g.pointsReward,
              config: g.config,
              active: true
            }
          });
        } catch {
          /* a parallel cold start already wrote this row */
        }
      }
    })().catch(() => {
      ready = null;
    });
  }
  return ready;
}
