import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

  const quizQuestions = [
    { q: 'ما عاصمة اليابان؟', options: ['طوكيو', 'سيول', 'بكين', 'بانكوك'], answer: 0 },
    { q: 'كم عدد أضلاع المثلث؟', options: ['2', '3', '4', '5'], answer: 1 },
    { q: 'ما أكبر كوكب في المجموعة الشمسية؟', options: ['الأرض', 'المريخ', 'المشتري', 'زحل'], answer: 2 },
    { q: 'من كتب رواية «مئة عام من العزلة»؟', options: ['ماركيز', 'بورخيس', 'نيرودا', 'كويلو'], answer: 0 },
    { q: 'ما ناتج ٧ × ٨؟', options: ['54', '56', '48', '64'], answer: 1 },
    { q: 'ما أطول نهر في قارة أفريقيا؟', options: ['الكونغو', 'النيجر', 'النيل', 'الزمبيزي'], answer: 2 },
    { q: 'كم عدد أيام السنة الكبيسة؟', options: ['364', '365', '366', '367'], answer: 2 },
    { q: 'ما الغاز الذي تحتاجه النباتات للبناء الضوئي؟', options: ['الأكسجين', 'ثاني أكسيد الكربون', 'النيتروجين', 'الهيدروجين'], answer: 1 },
    { q: 'من هو أول رئيس لمصر بعد ثورة ١٩٥٢؟', options: ['جمال عبد الناصر', 'محمد نجيب', 'أنور السادات', 'حسني مبارك'], answer: 1 },
    { q: 'ما وحدة قياس شدة التيار الكهربائي؟', options: ['الفولت', 'الأوم', 'الأمبير', 'الواط'], answer: 2 },
    { q: 'في أي قارة تقع دولة البرازيل؟', options: ['أمريكا الشمالية', 'أمريكا الجنوبية', 'أفريقيا', 'آسيا'], answer: 1 },
    { q: 'ما أصغر عدد أولي أكبر من ١٠؟', options: ['11', '13', '15', '17'], answer: 0 }
  ];
  const triviaQuestions = [
    { q: 'ما أطول نهر في العالم؟', options: ['النيل', 'الأمازون', 'المسيسبي', 'اليانغتسي'], answer: 0 },
    { q: 'في أي عام هبط الإنسان على القمر؟', options: ['1965', '1969', '1972', '1959'], answer: 1 },
    { q: 'ما العنصر الكيميائي رمزه O؟', options: ['الذهب', 'الفضة', 'الأكسجين', 'الحديد'], answer: 2 },
    { q: 'كم عدد قارات العالم؟', options: ['5', '6', '7', '8'], answer: 2 },
    { q: 'ما العملة الرسمية في اليابان؟', options: ['اليوان', 'الوون', 'الين', 'الروبية'], answer: 2 },
    { q: 'من اخترع المصباح الكهربائي التجاري؟', options: ['أديسون', 'تسلا', 'بيل', 'فاراداي'], answer: 0 },
    { q: 'ما أكبر محيط في العالم؟', options: ['الأطلسي', 'الهندي', 'الهادي', 'المتجمد الشمالي'], answer: 2 },
    { q: 'كم عدد عظام جسم الإنسان البالغ؟', options: ['186', '206', '226', '246'], answer: 1 },
    { q: 'ما عاصمة المملكة المغربية؟', options: ['الدار البيضاء', 'الرباط', 'مراكش', 'فاس'], answer: 1 },
    { q: 'ما الكوكب الأقرب إلى الشمس؟', options: ['الزهرة', 'عطارد', 'الأرض', 'المريخ'], answer: 1 }
  ];
  const puzzleQuestions = [
    { q: 'أكمل المتتالية: ٢، ٤، ٨، ١٦، …', options: ['20', '24', '32', '36'], answer: 2 },
    { q: 'أكمل المتتالية: ١، ١، ٢، ٣، ٥، ٨، …', options: ['11', '12', '13', '15'], answer: 2 },
    { q: 'إذا كان ٣ عمال ينجزون العمل في ٦ أيام، فكم يومًا يحتاج ٦ عمال؟', options: ['2', '3', '4', '12'], answer: 1 },
    { q: 'ساعة تتأخر دقيقتين كل ساعة. كم تتأخر في يوم كامل؟', options: ['24 دقيقة', '48 دقيقة', '36 دقيقة', '60 دقيقة'], answer: 1 },
    { q: 'أكمل: ٩، ٧، ٥، ٣، …', options: ['0', '1', '2', '4'], answer: 1 },
    { q: 'ما العدد الذي إذا ضربته في ٤ ثم أضفت ٦ كان الناتج ٣٠؟', options: ['4', '5', '6', '7'], answer: 2 },
    { q: 'قطعة قماش طولها ١٠ أمتار تُقص إلى قطع ٢ متر. كم قصّة تحتاج؟', options: ['4', '5', '6', '9'], answer: 0 },
    { q: 'أكمل المتتالية: ٢، ٦، ١٢، ٢٠، …', options: ['28', '30', '32', '36'], answer: 1 }
  ];

const games = [
  { slug: 'quiz-challenge', titleAr: 'تحدي المعلومات', titleEn: 'Quiz Challenge',
    description: 'أسئلة عامة سريعة — كل إجابة صحيحة تمنحك نقاطًا.', type: 'QUIZ',
    icon: '🧠', pointsReward: 20, config: { questions: quizQuestions, timeLimitSec: 120 } },
  { slug: 'memory-match', titleAr: 'لعبة الذاكرة', titleEn: 'Memory Match',
    description: 'اقلب البطاقات وطابق الأزواج بأقل عدد محاولات.', type: 'MEMORY',
    icon: '🃏', pointsReward: 15, config: { pairs: 6 } },
  { slug: 'reaction-speed', titleAr: 'سرعة الاستجابة', titleEn: 'Reaction Speed',
    description: 'اضغط فور ظهور اللون الذهبي — قِس سرعة رد فعلك.', type: 'REACTION',
    icon: '⚡', pointsReward: 10, config: { rounds: 5 } },
  { slug: 'trivia-daily', titleAr: 'تحدي المعرفة اليومي', titleEn: 'Daily Trivia',
    description: 'تحدٍّ معرفي يومي — مرة واحدة يوميًا.', type: 'DAILY_CHALLENGE',
    icon: '📅', pointsReward: 25, config: { questions: triviaQuestions, timeLimitSec: 90 } },
  { slug: 'logic-puzzle', titleAr: 'ألغاز المنطق', titleEn: 'Logic Puzzle',
    description: 'متتاليات وألغاز حسابية تحتاج تفكير — كل إجابة صحيحة بنقاط.', type: 'PUZZLE',
    icon: '🧩', pointsReward: 30, config: { questions: puzzleQuestions, timeLimitSec: 180 } }
];

async function main() {
  for (const g of games) {
    const row = await prisma.game.upsert({
      where: { slug: g.slug },
      update: { titleAr: g.titleAr, titleEn: g.titleEn, description: g.description, type: g.type as any, icon: g.icon, pointsReward: g.pointsReward, config: g.config as any, active: true },
      create: { slug: g.slug, titleAr: g.titleAr, titleEn: g.titleEn, description: g.description, type: g.type as any, icon: g.icon, pointsReward: g.pointsReward, config: g.config as any, active: true }
    });
    console.log('  ok', row.slug, row.type, 'questions=' + ((row.config as any)?.questions?.length ?? 0));
  }
  const all = await prisma.game.findMany({ where: { active: true }, select: { slug: true } });
  console.log('active games:', all.length);
}
main().finally(() => prisma.$disconnect());
