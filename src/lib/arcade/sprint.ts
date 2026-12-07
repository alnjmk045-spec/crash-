import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

const N = 5;
const LIMIT = 45;

/**
 * NUMBER SPRINT — twenty-five numbers scattered in a grid. Tap them from one
 * to twenty-five, in order, as fast as you can. A wrong tap costs a second.
 */
export function createSprint(): ArcadeGame {
  let nums: number[] = [];
  let next = 1;
  let clock = 0;
  let score = 0;
  let prevDown = false;
  let flash = { idx: -1, t: 0, good: true };
  let cell = 60;
  let x0 = 0;
  let y0 = 0;

  return {
    init(f) {
      const size = Math.min(f.w * 0.9, f.h * 0.66);
      cell = size / N;
      x0 = (f.w - size) / 2;
      y0 = f.h * 0.22;

      nums = [];
      for (let i = 1; i <= N * N; i++) nums.push(i);
      for (let i = nums.length - 1; i > 0; i--) {
        const j = Math.floor(f.rng() * (i + 1));
        [nums[i], nums[j]] = [nums[j]!, nums[i]!];
      }
      next = 1;
      clock = 0;
      score = 0;
      prevDown = false;
      flash = { idx: -1, t: 0, good: true };
      f.setScore(0);
    },

    update(f) {
      clock += f.dt;
      if (clock >= LIMIT) {
        f.setScore(score);
        f.over();
        return;
      }

      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const c = Math.floor((f.input.pointer.x - x0) / cell);
        const r = Math.floor((f.input.pointer.y - y0) / cell);
        if (c >= 0 && c < N && r >= 0 && r < N) {
          const i = r * N + c;
          if (nums[i] === next) {
            const left = Math.max(0, LIMIT - clock) / LIMIT;
            score += 8 + Math.round(left * 14);
            f.setScore(score);
            flash = { idx: i, t: 0.18, good: true };
            next += 1;
            if (next > N * N) {
              score += 60;
              f.setScore(score);
              f.over();
              return;
            }
          } else {
            clock += 1.5;
            flash = { idx: i, t: 0.18, good: false };
          }
        }
      }
      prevDown = down;
      if (flash.t > 0) flash.t -= f.dt;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(127,209,224,0.07)');
      const left = Math.max(0, LIMIT - clock);

      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, w * 0.2, 44, w * 0.6, 8, 4);
      ctx.fill();
      ctx.fillStyle = left > 10 ? 'rgba(232,182,76,0.9)' : 'rgba(248,113,113,0.9)';
      roundRect(ctx, w * 0.2, 44, (w * 0.6 * left) / LIMIT, 8, 4);
      ctx.fill();

      for (let i = 0; i < N * N; i++) {
        const c = i % N;
        const r = Math.floor(i / N);
        const x = x0 + c * cell;
        const y = y0 + r * cell;
        const pad = cell * 0.08;
        const active = flash.idx === i && flash.t > 0;
        ctx.fillStyle = active
          ? flash.good
            ? 'rgba(74,222,128,0.3)'
            : 'rgba(248,113,113,0.3)'
          : 'rgba(255,255,255,0.05)';
        roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.18);
        ctx.fill();
        ctx.strokeStyle = 'rgba(232,182,76,0.2)';
        ctx.lineWidth = 1;
        ctx.stroke();
        text(ctx, String(nums[i]), x + cell / 2, y + cell / 2, Math.min(24, cell * 0.42), '#ffffff');
      }

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `التالي ${next}`, 14, 20, 12, '#ffe6a8', 'left');
      text(ctx, `${Math.ceil(left)} ثانية`, w / 2, h - 14, 11, 'rgba(255,255,255,0.4)');
    }
  };
}
