import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

const ROUNDS = 10;

/**
 * NUMBER LINE — a number is given and a line runs from zero to a hundred.
 * Tap where the number belongs. The closer you land, the more it pays.
 */
export function createNumline(): ArcadeGame {
  let target = 50;
  let index = 0;
  let score = 0;
  let prevDown = false;
  let lastGap = -1;
  let markX = -1;

  function deal(f: Parameters<ArcadeGame['init']>[0]) {
    target = 4 + Math.floor(f.rng() * 93);
  }

  return {
    init(f) {
      index = 0;
      score = 0;
      prevDown = false;
      lastGap = -1;
      markX = -1;
      deal(f);
      f.setScore(0);
    },

    update(f) {
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const x0 = f.w * 0.08;
        const lineW = f.w * 0.84;
        const value = ((f.input.pointer.x - x0) / lineW) * 100;
        lastGap = Math.abs(value - target);
        markX = f.input.pointer.x;
        score += Math.max(0, 20 - Math.round(lastGap));
        f.setScore(score);
        index += 1;
        if (index >= ROUNDS) {
          f.setScore(score);
          f.over();
          return;
        }
        deal(f);
      }
      prevDown = down;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(127,209,224,0.07)');
      const x0 = w * 0.08;
      const lineW = w * 0.84;
      const y = h * 0.52;

      text(ctx, 'حط الرقم في مكانه على الخط', w / 2, h * 0.18, Math.min(13, w * 0.038), 'rgba(255,255,255,0.55)');
      glow(ctx, GOLD, 20, () => text(ctx, String(target), w / 2, h * 0.34, Math.min(48, w * 0.17), '#ffe6a8'));

      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + lineW, y);
      ctx.stroke();

      for (let v = 0; v <= 100; v += 10) {
        const x = x0 + (lineW * v) / 100;
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.beginPath();
        ctx.moveTo(x, y - 8);
        ctx.lineTo(x, y + 8);
        ctx.stroke();
        text(ctx, String(v), x, y + 26, Math.min(11, w * 0.03), 'rgba(255,255,255,0.45)');
      }

      if (markX >= 0) {
        ctx.fillStyle = 'rgba(232,182,76,0.9)';
        roundRect(ctx, markX - 3, y - 22, 6, 44, 3);
        ctx.fill();
      }

      if (lastGap >= 0) {
        text(
          ctx,
          lastGap < 3 ? 'قريب جدا' : lastGap < 10 ? 'قريب' : 'بعيد',
          w / 2,
          y + 64,
          Math.min(16, w * 0.045),
          lastGap < 3 ? '#4ade80' : lastGap < 10 ? '#ffe6a8' : '#f87171'
        );
      }

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `سؤال ${index + 1}/${ROUNDS}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
