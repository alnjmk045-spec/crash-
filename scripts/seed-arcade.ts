import { PrismaClient, Prisma, type GameType } from '@prisma/client';

const prisma = new PrismaClient();

type Seed = {
  slug: string;
  titleAr: string;
  titleEn: string;
  description: string;
  type: GameType;
  icon: string;
  pointsReward: number;
  config: Prisma.InputJsonObject;
};

const GAMES: Seed[] = [
  {
    slug: 'neon-runner',
    titleAr: 'عدّاء النيون',
    titleEn: 'Neon Runner',
    description:
      'اجرِ في مدينة نيون لا تنتهي، اقفز فوق العوائق وانزل تحت الدرونات. السرعة تزيد كل ثانية — كل ما تعيش أطول، النقاط تزيد.',
    type: 'ARCADE' as GameType,
    icon: '🏃',
    pointsReward: 25,
    config: {
      engine: 'runner',
      maxScore: 1000,
      accent: 'rgba(232,182,76,0.55)',
      hintAr: 'مسافة أو ↑ للقفز · ↓ للانزلاق · الماوس يعمل كذلك',
      hintEn: 'Space / ↑ to jump · ↓ to slide · mouse works too'
    }
  },
  {
    slug: 'void-strike',
    titleAr: 'غزو الفضاء',
    titleEn: 'Void Strike',
    description:
      'سفينة فضائية وحيدة في مواجهة موجات لا تنتهي. حرّك السفينة واضرب بلا توقف — كل إصابة نقطة، وكل ارتطام يكلّفك حياة.',
    type: 'ARCADE' as GameType,
    icon: '🚀',
    pointsReward: 25,
    config: {
      engine: 'shooter',
      maxScore: 1000,
      accent: 'rgba(127,209,224,0.5)',
      hintAr: 'حرّك بالماوس أو الأسهم · اضغط باستمرار للإطلاق',
      hintEn: 'Move with the mouse or arrows · hold to fire'
    }
  },
  {
    slug: 'sky-stack',
    titleAr: 'برج السماء',
    titleEn: 'Sky Stack',
    description:
      'قطعة تتحرك يمينًا ويسارًا — اضغط في اللحظة الصح. الجزء الزائد يُقطع، والبرج يعلى. دقة التوقيت هي كل الفرق.',
    type: 'ARCADE' as GameType,
    icon: '🏗️',
    pointsReward: 20,
    config: {
      engine: 'stack',
      maxScore: 1000,
      accent: 'rgba(167,139,250,0.5)',
      hintAr: 'اضغط مسافة أو الماوس لإسقاط القطعة',
      hintEn: 'Tap space or click to drop the block'
    }
  },
  {
    slug: 'neon-breaker',
    titleAr: 'كاسر الطوب',
    titleEn: 'Neon Breaker',
    description:
      'مضرب وكرة وجدار من الطوب المضيء. حافظ على الكرة في اللعب، اكسر كل الطوب، وكل مستوى أسرع من اللي قبله.',
    type: 'ARCADE' as GameType,
    icon: '🧱',
    pointsReward: 20,
    config: {
      engine: 'breaker',
      maxScore: 1000,
      accent: 'rgba(255,140,90,0.5)',
      hintAr: 'حرّك المضرب بالماوس أو ← → · اضغط للإطلاق',
      hintEn: 'Move the paddle with the mouse or ← → · tap to launch'
    }
  },
  {
    slug: 'neon-serpent',
    titleAr: 'الأفعى النيون',
    titleEn: 'Neon Serpent',
    description:
      'اللعبة الكلاسيكية بنسخة فخمة: كل ثمرة تطوّل الأفعى وتسرّعها. الجدار ونفسك هما الخطر الوحيد.',
    type: 'ARCADE' as GameType,
    icon: '🐍',
    pointsReward: 20,
    config: {
      engine: 'serpent',
      maxScore: 1000,
      accent: 'rgba(120,255,180,0.45)',
      hintAr: 'الأسهم أو WASD · أو اسحب بإصبعك على الشاشة',
      hintEn: 'Arrows or WASD · or drag with your finger'
    }
  }
];

const RETIRE = ['memory-match', 'reaction-speed', 'logic-puzzle'];

async function main() {
  for (const g of GAMES) {
    await prisma.game.upsert({
      where: { slug: g.slug },
      update: {
        titleAr: g.titleAr,
        titleEn: g.titleEn,
        description: g.description,
        type: g.type,
        icon: g.icon,
        pointsReward: g.pointsReward,
        config: g.config,
        active: true
      },
      create: g
    });
    console.log('seeded', g.slug);
  }

  const retired = await prisma.game.updateMany({
    where: { slug: { in: RETIRE } },
    data: { active: false }
  });
  console.log('retired', retired.count);

  const all = await prisma.game.findMany({
    select: { slug: true, type: true, active: true, pointsReward: true },
    orderBy: { createdAt: 'asc' }
  });
  console.table(all);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
