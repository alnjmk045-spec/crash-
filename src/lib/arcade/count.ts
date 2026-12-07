import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Dot = { x: number; y: number };

const ROUNDS = 10;
const SHOW = 1.1;

/**
 * GOLD COUNT — dots flash on the board, then vanish. Pick how many there were.
 * Ten boards.
 */
export function createCount(): ArcadeGame {
  let dots: Dot[] = [];
  let options: number[] = [];
  let boxes: { x: number; y: number; w: number; h: number }[] = [];
  let answer = 0;
  let shownAt = 0;
  let phase: 'show' | 'ask' = 'show';
  let index = 0;
  let score = 0;
  let prevDown = false;
  let flash = { idx: -1, good: false, t: 0 };

  function deal(f: Parameters<ArcadeGame['init']>[0]) {
    answer = 5 + Math.floor(f.rng() * 20);
    dots = [];
    for (let i = 0; i < answer; i++) {
      dots.push({ x: 0.12 + f.rng() * 0.76, y: 0.24 + f.rng() * 0.34 });
    }
    options = [answer];
    let guard = 0;
    while (options.length < 4 && guard < 80) {
      guard += 1;
      const delta = Math.floor(f.rng() * 7) - 3;
      const candidate = answer + (delta === 0 ? 4 : delta);
      if (candidate > 0 && !options.includes(candidate)) options.push(candidate);
    }
    while (options.length < 4) options.push(answer + options.length * 2);
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(f.rng() * (i + 1));
      [options[i], options[j]] = [options[j]!, options[i]!];
    }
    phase = 'show';
    shownAt = f.t;
  }

  return {
    init(f) {
      const bw = f.w * 0.4;
      const bh = Math.max(38, f.h * 0.1);
      const gap = 10;
      const left = (f.w - bw * 2 - gap) / 2;
      const top = f.h * 0.68;
      boxes = [
        { x: left, y: top, w: bw, h: bh },
        { x: left + bw + gap, y: top, w: bw, h: bh },
        { x: left, y: top + bh + gap, w: bw, h: bh },
        { x: left + bw + gap, y: top + bh + gap, w: bw, h: bh }
      ];
      index = 0;
      score = 0;
      prevDown = false;
      flash = { idx: -1, good: false, t: 0 };
      deal(f);
      f.setScore(0);
    },

    update(f) {
      if (phase === 'show') {
        if (f.t - shownAt >= SHOW) phase = 'ask';
        return;
      }
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const px = f.input.pointer.x;
        const py = f.input.pointer.y;
        boxes.forEach((b, i) => {
          if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
            if (options[i] === answer) {
              score += 15;
              f.setScore(score);
              flash = { idx: i, good: true, t: 0.2 };
            } else {
              flash = { idx: i, good: false, t: 0.2 };
            }
            index += 1;
            if (index >= ROUNDS) {
              f.setScore(score);
              f.over();
              return;
            }
            deal(f);
          }
        });
      }
      prevDown = down;
      if (flash.t > 0) flash.t -= f.dt;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(255,140,180,0.06)');

      if (phase === 'show') {
        for (const d of dots) {
          glow(ctx, GOLD, 10, () => {
            ctx.fillStyle = '#ffe6a8';
            ctx.beginPath();
            ctx.arc(d.x * w, d.y * h, Math.max(5, w * 0.016), 0, Math.PI * 2);
            ctx.fill();
          });
        }
        text(ctx, 'عد النقط', w / 2, h * 0.16, Math.min(13, w * 0.038), 'rgba(255,255,255,0.55)');
      } else {
        text(ctx, 'كان فيه كام نقطة؟', w / 2, h * 0.4, Math.min(22, w * 0.065), '#ffe6a8');
        boxes.forEach((b, i) => {
          const active = flash.idx === i && flash.t > 0;
          ctx.fillStyle = active
            ? flash.good
              ? 'rgba(74,222,128,0.3)'
              : 'rgba(248,113,113,0.3)'
            : 'rgba(255,255,255,0.06)';
          roundRect(ctx, b.x, b.y, b.w, b.h, 12);
          ctx.fill();
          ctx.strokeStyle = 'rgba(232,182,76,0.25)';
          ctx.lineWidth = 1;
          ctx.stroke();
          text(ctx, String(options[i]), b.x + b.w / 2, b.y + b.h / 2, Math.min(24, b.h * 0.5), '#ffffff');
        });
      }

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `لوحة ${index + 1}/${ROUNDS}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
