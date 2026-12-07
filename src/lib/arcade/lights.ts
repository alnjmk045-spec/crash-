import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

const N = 5;

/**
 * LIGHTS OUT — every tap flips a light and its four neighbours. Put them all
 * out. Twenty-four taps, and the fewer you use the more the finish pays.
 */
export function createLights(): ArcadeGame {
  let grid: boolean[] = [];
  let moves = 0;
  let score = 0;
  let prevDown = false;
  let cell = 60;
  let x0 = 0;
  let y0 = 0;
  let flash = { idx: -1, t: 0 };
  let solved = false;

  const LIMIT = 24;

  function litCount() {
    return grid.reduce((n, on) => n + (on ? 1 : 0), 0);
  }

  function toggle(i: number) {
    const r = Math.floor(i / N);
    const c = i % N;
    const flip = (rr: number, cc: number) => {
      if (rr < 0 || cc < 0 || rr >= N || cc >= N) return;
      const k = rr * N + cc;
      grid[k] = !grid[k];
    };
    flip(r, c);
    flip(r - 1, c);
    flip(r + 1, c);
    flip(r, c - 1);
    flip(r, c + 1);
  }

  return {
    init(f) {
      const size = Math.min(f.w * 0.9, f.h * 0.62);
      cell = size / N;
      x0 = (f.w - size) / 2;
      y0 = f.h * 0.2;

      grid = new Array(N * N).fill(false);
      // A puzzle built by tapping a solved board, so it always has a solution.
      const taps = 6 + Math.floor(f.rng() * 6);
      for (let i = 0; i < taps; i++) {
        toggle(Math.floor(f.rng() * N * N));
      }
      if (litCount() === 0) toggle(Math.floor(f.rng() * N * N));

      moves = 0;
      score = 0;
      prevDown = false;
      flash = { idx: -1, t: 0 };
      solved = false;
      f.setScore(0);
    },

    update(f) {
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown && !solved) {
        const px = f.input.pointer.x;
        const py = f.input.pointer.y;
        const c = Math.floor((px - x0) / cell);
        const r = Math.floor((py - y0) / cell);
        if (c >= 0 && c < N && r >= 0 && r < N) {
          const i = r * N + c;
          const before = litCount();
          toggle(i);
          const after = litCount();
          moves += 1;
          flash = { idx: i, t: 0.18 };
          if (after < before) {
            score += 6 * (before - after);
            f.setScore(score);
          }
          if (after === 0) {
            solved = true;
            score += 100 + Math.max(0, LIMIT - moves) * 8;
            f.setScore(score);
            f.over();
            return;
          }
          if (moves >= LIMIT) {
            f.setScore(score);
            f.over();
            return;
          }
        }
      }
      prevDown = down;
      if (flash.t > 0) flash.t -= f.dt;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(255,214,120,0.06)');

      text(ctx, 'كل دوسة بتقلب النور واللي حواليه — طفّيهم كلهم', w / 2, h * 0.11, Math.min(12, w * 0.035), 'rgba(255,255,255,0.5)');

      for (let i = 0; i < N * N; i++) {
        const r = Math.floor(i / N);
        const c = i % N;
        const x = x0 + c * cell;
        const y = y0 + r * cell;
        const pad = cell * 0.08;
        const on = grid[i];
        const active = flash.idx === i && flash.t > 0;

        ctx.fillStyle = on
          ? active
            ? 'rgba(255,240,190,0.95)'
            : 'rgba(232,182,76,0.85)'
          : active
            ? 'rgba(255,255,255,0.16)'
            : 'rgba(255,255,255,0.05)';
        roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.18);
        if (on) {
          glow(ctx, GOLD, 16, () => ctx.fill());
        } else {
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(232,182,76,0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      const left = LIMIT - moves;
      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `${left} دوسة`, 14, 20, 11, left > 6 ? 'rgba(255,255,255,0.45)' : 'rgba(248,113,113,0.8)', 'left');
      text(ctx, `${litCount()} نور`, 14, h - 12, 10, 'rgba(255,255,255,0.35)', 'left');
    }
  };
}
