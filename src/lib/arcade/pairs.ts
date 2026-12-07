import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

const COLS = 4;
const ROWS = 5;
const PAIRS = 10;
const LIMIT = 40;

/**
 * GOLD PAIRS — ten pairs face down. Flip two at a time and remember where they
 * were. Forty flips to clear the board.
 */
export function createPairs(): ArcadeGame {
  let values: number[] = [];
  let open: boolean[] = [];
  let done: boolean[] = [];
  let first = -1;
  let lock = 0;
  let flips = 0;
  let matched = 0;
  let score = 0;
  let prevDown = false;
  let cell = 60;
  let x0 = 0;
  let y0 = 0;

  function closeAll() {
    for (let i = 0; i < values.length; i++) if (!done[i]) open[i] = false;
    first = -1;
  }

  return {
    init(f) {
      const size = Math.min(f.w * 0.92, f.h * 0.72);
      cell = Math.min(size / COLS, (f.h * 0.72) / ROWS);
      x0 = (f.w - cell * COLS) / 2;
      y0 = f.h * 0.2;

      values = [];
      for (let i = 0; i < PAIRS; i++) values.push(i, i);
      for (let i = values.length - 1; i > 0; i--) {
        const j = Math.floor(f.rng() * (i + 1));
        [values[i], values[j]] = [values[j]!, values[i]!];
      }
      open = new Array(values.length).fill(false);
      done = new Array(values.length).fill(false);
      first = -1;
      lock = 0;
      flips = 0;
      matched = 0;
      score = 0;
      prevDown = false;
      f.setScore(0);
    },

    update(f) {
      if (lock > 0) {
        lock -= f.dt;
        if (lock <= 0) closeAll();
        return;
      }

      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const c = Math.floor((f.input.pointer.x - x0) / cell);
        const r = Math.floor((f.input.pointer.y - y0) / cell);
        if (c >= 0 && c < COLS && r >= 0 && r < ROWS) {
          const i = r * COLS + c;
          if (i < values.length && !done[i] && !open[i]) {
            open[i] = true;
            if (first < 0) {
              first = i;
            } else {
              flips += 1;
              if (values[first] === values[i]) {
                done[first] = true;
                done[i] = true;
                matched += 1;
                score += 12;
                f.setScore(score);
                first = -1;
                if (matched === PAIRS) {
                  score += 40 + Math.max(0, LIMIT - flips) * 2;
                  f.setScore(score);
                  f.over();
                  return;
                }
              } else {
                lock = 0.75;
              }
              if (flips >= LIMIT) {
                f.setScore(score);
                f.over();
                return;
              }
            }
          }
        }
      }
      prevDown = down;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(232,182,76,0.06)');
      const pad = cell * 0.08;

      for (let i = 0; i < values.length; i++) {
        const c = i % COLS;
        const r = Math.floor(i / COLS);
        const x = x0 + c * cell;
        const y = y0 + r * cell;
        const shown = open[i] || done[i];
        ctx.fillStyle = done[i]
          ? 'rgba(74,222,128,0.25)'
          : shown
            ? 'rgba(232,182,76,0.85)'
            : 'rgba(255,255,255,0.06)';
        if (shown && !done[i]) {
          glow(ctx, GOLD, 14, () => {
            roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.16);
            ctx.fill();
          });
        } else {
          roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.16);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(232,182,76,0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
        if (shown) {
          text(
            ctx,
            String(values[i]! + 1),
            x + cell / 2,
            y + cell / 2,
            Math.min(22, cell * 0.42),
            done[i] ? '#d1fae5' : '#141005'
          );
        }
      }

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `${LIMIT - flips} قلب`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
      text(ctx, `${matched}/${PAIRS} زوج`, w / 2, h - 14, 11, 'rgba(255,255,255,0.4)');
    }
  };
}
