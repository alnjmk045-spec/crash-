import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Cell = { x: number; y: number; w: number; h: number };

const COLS = 3;
const ROWS = 4;
const GAP = 10;

/**
 * ODD ONE OUT — a grid of identical tiles, one of them is drawn differently.
 * Tap the one that does not match. Twelve grids, four seconds each.
 */
export function createOdd(): ArcadeGame {
  let cells: Cell[] = [];
  let oddIndex = 0;
  let oddKind = 0;
  let tried: boolean[] = [];
  let index = 0;
  let score = 0;
  let hits = 0;
  let roundAt = 0;
  let prevDown = false;
  let flash = { idx: -1, good: false, t: 0 };

  const ROUNDS = 12;
  const LIMIT = 4;

  function deal(f: Parameters<ArcadeGame['init']>[0]) {
    oddIndex = Math.floor(f.rng() * COLS * ROWS);
    oddKind = Math.floor(f.rng() * 2);
    tried = new Array(COLS * ROWS).fill(false);
  }

  function advance(f: Parameters<ArcadeGame['init']>[0]) {
    index += 1;
    roundAt = f.t;
    if (index >= ROUNDS) {
      f.over();
      return;
    }
    deal(f);
  }

  return {
    init(f) {
      const x0 = f.w * 0.08;
      const x1 = f.w * 0.92;
      const y0 = f.h * 0.24;
      const y1 = f.h * 0.94;
      const tw = (x1 - x0 - GAP * (COLS - 1)) / COLS;
      const th = (y1 - y0 - GAP * (ROWS - 1)) / ROWS;
      cells = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          cells.push({ x: x0 + c * (tw + GAP), y: y0 + r * (th + GAP), w: tw, h: th });
        }
      }
      index = 0;
      score = 0;
      hits = 0;
      roundAt = 0;
      prevDown = false;
      flash = { idx: -1, good: false, t: 0 };
      deal(f);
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
        cells.forEach((c, i) => {
          if (px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h) {
            if (i === oddIndex) {
              hits += 1;
              score += 10 + Math.round(left * 5);
              f.setScore(score);
              flash = { idx: i, good: true, t: 0.22 };
              advance(f);
            } else {
              tried[i] = true;
              flash = { idx: i, good: false, t: 0.22 };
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

      const left = Math.max(0, LIMIT - (f.t - roundAt));
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, w * 0.2, 44, w * 0.6, 8, 4);
      ctx.fill();
      ctx.fillStyle = left > 1.2 ? 'rgba(232,182,76,0.9)' : 'rgba(248,113,113,0.9)';
      roundRect(ctx, w * 0.2, 44, (w * 0.6 * left) / LIMIT, 8, 4);
      ctx.fill();

      text(ctx, 'دوس على الشكل اللي مش زي الباقي', w / 2, h * 0.16, Math.min(13, w * 0.038), 'rgba(255,255,255,0.55)');

      cells.forEach((c, i) => {
        const odd = i === oddIndex;
        const active = flash.idx === i && flash.t > 0;
        const pad = Math.min(c.w, c.h) * 0.16;
        ctx.fillStyle = active
          ? flash.good
            ? 'rgba(74,222,128,0.28)'
            : 'rgba(248,113,113,0.26)'
          : tried[i]
            ? 'rgba(255,255,255,0.03)'
            : 'rgba(255,255,255,0.06)';
        roundRect(ctx, c.x, c.y, c.w, c.h, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(232,182,76,0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const cx = c.x + c.w / 2;
        const cy = c.y + c.h / 2;
        const side = Math.min(c.w, c.h) - pad * 2;

        glow(ctx, GOLD, odd ? 14 : 6, () => {
          ctx.strokeStyle = odd ? '#ffe6a8' : 'rgba(232,182,76,0.75)';
          ctx.lineWidth = Math.max(2, side * 0.09);
          roundRect(ctx, cx - side / 2, cy - side / 2, side, side, side * 0.28);
          ctx.stroke();
        });

        // The tell: the same tile, but the notch sits in the opposite corner.
        const nx = odd ? cx + side * 0.22 : cx - side * 0.22;
        const ny = odd ? cy - side * 0.22 : cy + side * 0.22;
        ctx.fillStyle = oddKind === 0 ? '#ffe6a8' : '#7fd1e0';
        ctx.beginPath();
        ctx.arc(nx, ny, side * 0.11, 0, Math.PI * 2);
        ctx.fill();
      });

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `شبكة ${index + 1}/${ROUNDS}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
      text(ctx, `${hits} صح`, 14, h - 12, 10, 'rgba(255,255,255,0.35)', 'left');
    }
  };
}
