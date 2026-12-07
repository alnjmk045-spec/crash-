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
