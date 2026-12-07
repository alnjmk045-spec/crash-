import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Cell = { x: number; y: number; w: number; h: number };

const WORDS = [
  'مدرسة',
  'مكتبة',
  'مفتاح',
  'سماعة',
  'طائرة',
  'سفينة',
  'جزيرة',
  'مدينة',
  'تمساح',
  'خريطة',
  'ملعقة',
  'سبورة',
  'جريدة',
  'مزرعة',
  'قرصان',
  'مصباح',
  'منارة',
  'عاصفة',
  'قافلة',
  'شمسية'
];

const ROUNDS = 8;

/**
 * GOLD WORDS — the letters of an Arabic word are shuffled. Tap them in the
 * right order to spell it. Three wrong words and the run ends.
 */
export function createWords(): ArcadeGame {
  let word = '';
  let tiles: string[] = [];
  let picked: number[] = [];
  let tileBoxes: Cell[] = [];
  let slotBoxes: Cell[] = [];
  let index = 0;
  let score = 0;
  let lives = 3;
  let prevDown = false;
  let flash = { good: false, t: 0 };

  function deal(f: Parameters<ArcadeGame['init']>[0]) {
    word = WORDS[Math.floor(f.rng() * WORDS.length)]!;
    tiles = word.split('');
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(f.rng() * (i + 1));
      [tiles[i], tiles[j]] = [tiles[j]!, tiles[i]!];
    }
    picked = [];
  }

  return {
    init(f) {
      const gap = 10;
      const slotW = Math.min((f.w * 0.86 - gap * 4) / 5, 58);
      const slotH = slotW * 1.15;
      const totalW = slotW * 5 + gap * 4;
      const sx = (f.w - totalW) / 2;
      slotBoxes = [0, 1, 2, 3, 4].map((i) => ({ x: sx + i * (slotW + gap), y: f.h * 0.3, w: slotW, h: slotH }));

      const tW = slotW;
      const tTotal = tW * 5 + gap * 4;
      const tx = (f.w - tTotal) / 2;
      tileBoxes = [0, 1, 2, 3, 4].map((i) => ({ x: tx + i * (tW + gap), y: f.h * 0.62, w: tW, h: tW }));

      index = 0;
      score = 0;
      lives = 3;
      prevDown = false;
      flash = { good: false, t: 0 };
      deal(f);
      f.setScore(0);
    },

    update(f) {
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const px = f.input.pointer.x;
        const py = f.input.pointer.y;
        const inBox = (b: Cell) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;

        slotBoxes.forEach((b, i) => {
          if (inBox(b) && picked.length > i) picked.splice(i, 1);
        });

        tileBoxes.forEach((b, i) => {
          if (!inBox(b) || picked.includes(i) || picked.length >= 5) return;
          picked.push(i);
          if (picked.length === 5) {
            const guess = picked.map((k) => tiles[k]).join('');
            if (guess === word) {
              score += 25 + lives * 5;
              f.setScore(score);
              flash = { good: true, t: 0.3 };
              index += 1;
              if (index >= ROUNDS) {
                score += 40;
                f.setScore(score);
                f.over();
                return;
              }
              deal(f);
            } else {
              lives -= 1;
              flash = { good: false, t: 0.3 };
              if (lives <= 0) {
                f.setScore(score);
                f.over();
                return;
              }
              picked = [];
            }
          }
        });
      }
      prevDown = down;
      if (flash.t > 0) flash.t -= f.dt;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(167,139,250,0.08)');

      slotBoxes.forEach((b, i) => {
        const letterIndex = picked[i];
        const filled = letterIndex !== undefined;
        ctx.fillStyle = filled ? 'rgba(232,182,76,0.16)' : 'rgba(255,255,255,0.05)';
        roundRect(ctx, b.x, b.y, b.w, b.h, 12);
        ctx.fill();
        ctx.strokeStyle = filled ? 'rgba(232,182,76,0.6)' : 'rgba(255,255,255,0.15)';
        ctx.lineWidth = filled ? 2 : 1;
        ctx.stroke();
        if (filled) {
          text(ctx, tiles[letterIndex]!, b.x + b.w / 2, b.y + b.h / 2, Math.min(28, b.w * 0.55), '#ffe6a8');
        }
      });

      tileBoxes.forEach((b, i) => {
        const used = picked.includes(i);
        ctx.fillStyle = used ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.08)';
        roundRect(ctx, b.x, b.y, b.w, b.h, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(232,182,76,0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();
        if (!used) {
          glow(ctx, GOLD, 8, () => text(ctx, tiles[i]!, b.x + b.w / 2, b.y + b.h / 2, Math.min(26, b.w * 0.5), '#ffffff'));
        }
      });

      if (flash.t > 0) {
        text(
          ctx,
          flash.good ? 'صح' : 'غلط',
          w / 2,
          h * 0.51,
          Math.min(20, w * 0.06),
          flash.good ? '#4ade80' : '#f87171'
        );
      }

      text(ctx, 'رتّب الحروف وخليها كلمة', w / 2, h * 0.16, Math.min(13, w * 0.038), 'rgba(255,255,255,0.55)');
      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `كلمة ${index + 1}/${ROUNDS}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < lives ? 'rgba(248,113,113,0.9)' : 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.arc(w - 16 - i * 16, 44, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
}
