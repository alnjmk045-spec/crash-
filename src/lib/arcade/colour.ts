import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

const NAMES = ['أحمر', 'أخضر', 'أزرق', 'أصفر'];
const INKS = ['#ef4444', '#4ade80', '#60a5fa', '#facc15'];

/**
 * COLOUR MATCH — the word and its colour disagree. Tap the colour of the ink,
 * not what the word says. Fifteen rounds, three seconds each.
 */
export function createColour(): ArcadeGame {
  let wordIndex = 0;
  let inkIndex = 0;
  let index = 0;
  let score = 0;
  let hits = 0;
  let roundAt = 0;
  let prevDown = false;
  let buttons: { x: number; y: number; w: number; h: number }[] = [];
  let flash = { idx: -1, good: false, t: 0 };

  const ROUNDS = 15;
  const LIMIT = 3;

  function newRound(f: Parameters<ArcadeGame['init']>[0]) {
    wordIndex = Math.floor(f.rng() * 4);
    inkIndex = Math.floor(f.rng() * 4);
    if (inkIndex === wordIndex && f.rng() < 0.6) inkIndex = (inkIndex + 1) % 4;
  }

  function advance(f: Parameters<ArcadeGame['init']>[0]) {
    index += 1;
    roundAt = f.t;
    if (index >= ROUNDS) {
      f.over();
      return;
    }
    newRound(f);
  }

  return {
    init(f) {
      buttons = [0, 1, 2, 3].map((i) => ({
        x: f.w * 0.08 + (i % 2) * (f.w * 0.46),
        y: f.h * 0.58 + Math.floor(i / 2) * (f.h * 0.16),
        w: f.w * 0.38,
        h: Math.max(40, f.h * 0.12)
      }));
      index = 0;
      score = 0;
      hits = 0;
      roundAt = 0;
      prevDown = false;
      flash = { idx: -1, good: false, t: 0 };
      newRound(f);
      f.setScore(0);
    },

    update(f) {
      const left = LIMIT - (f.t - roundAt);
      if (left <= 0) {
        advance(f);
        return;
      }
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const px = f.input.pointer.x;
        const py = f.input.pointer.y;
        buttons.forEach((b, i) => {
          if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
            if (i === inkIndex) {
              hits += 1;
              score += 10 + Math.round(left * 3);
              f.setScore(score);
              flash = { idx: i, good: true, t: 0.2 };
            } else {
              flash = { idx: i, good: false, t: 0.2 };
            }
            advance(f);
          }
        });
      }
      prevDown = down;
      if (flash.t > 0) flash.t -= f.dt;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(200,160,255,0.07)');

      const left = Math.max(0, LIMIT - (f.t - roundAt));
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, w * 0.2, 44, w * 0.6, 8, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(232,182,76,0.9)';
      roundRect(ctx, w * 0.2, 44, (w * 0.6 * left) / LIMIT, 8, 4);
      ctx.fill();

      glow(ctx, INKS[inkIndex], 24, () =>
        text(ctx, NAMES[wordIndex], w / 2, h * 0.33, Math.min(56, w * 0.2), INKS[inkIndex])
      );
      text(ctx, 'دوس على لون الحبر', w / 2, h * 0.45, 12, 'rgba(255,255,255,0.5)');

      buttons.forEach((b, i) => {
        const active = flash.idx === i && flash.t > 0;
        ctx.fillStyle = active ? (flash.good ? 'rgba(74,222,128,0.3)' : 'rgba(248,113,113,0.3)') : 'rgba(255,255,255,0.06)';
        roundRect(ctx, b.x, b.y, b.w, b.h, 12);
        ctx.fill();
        ctx.fillStyle = INKS[i];
        ctx.beginPath();
        ctx.arc(b.x + 22, b.y + b.h / 2, 9, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, NAMES[i], b.x + b.w / 2 + 10, b.y + b.h / 2, Math.min(20, b.h * 0.42), '#ffffff');
      });

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `جولة ${index + 1}/${ROUNDS}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
