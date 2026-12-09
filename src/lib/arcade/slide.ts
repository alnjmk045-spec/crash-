import { type ArcadeGame, paintBackdrop, roundRect, text, GOLD } from './types';

const N = 4;
const LIMIT = 120;

/**
 * GOLD SLIDE — the classic fifteen puzzle. Tap a tile next to the gap to slide
 * it. Put every tile back in order, in as few moves as you can.
 */
export function createSlide(): ArcadeGame {
  let tiles: number[] = [];
  let moves = 0;
  let score = 0;
  let prevDown = false;
  let cell = 60;
  let x0 = 0;
  let y0 = 0;
  let flash = { idx: -1, t: 0 };

  function home(i: number) {
    return tiles[i] === i + 1;
  }

  function placed() {
    let n = 0;
    for (let i = 0; i < N * N - 1; i++) if (home(i)) n += 1;
    return n;
  }

  return {
    init(f) {
      const size = Math.min(f.w * 0.92, f.h * 0.7);
      cell = size / N;
      x0 = (f.w - size) / 2;
      y0 = f.h * 0.2;

      tiles = [];
      for (let i = 1; i < N * N; i++) tiles.push(i);
      tiles.push(0);

      // Shuffle by real moves from the solved board, so the puzzle stays solvable.
      let blank = N * N - 1;
      let last = -1;
      for (let k = 0; k < 90; k++) {
        const r = Math.floor(blank / N);
        const c = blank % N;
        const options: number[] = [];
        if (r > 0) options.push(blank - N);
        if (r < N - 1) options.push(blank + N);
        if (c > 0) options.push(blank - 1);
        if (c < N - 1) options.push(blank + 1);
        const pick = options.filter((o) => o !== last);
        const to = pick[Math.floor(f.rng() * pick.length)] ?? options[0]!;
        [tiles[blank], tiles[to]] = [tiles[to]!, tiles[blank]!];
        last = blank;
        blank = to;
      }

      moves = 0;
      score = 0;
      prevDown = false;
      flash = { idx: -1, t: 0 };
      f.setScore(0);
    },

    update(f) {
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const c = Math.floor((f.input.pointer.x - x0) / cell);
        const r = Math.floor((f.input.pointer.y - y0) / cell);
        if (c >= 0 && c < N && r >= 0 && r < N) {
          const i = r * N + c;
          const blank = tiles.indexOf(0);
          const br = Math.floor(blank / N);
          const bc = blank % N;
          const adjacent = Math.abs(br - r) + Math.abs(bc - c) === 1;
          if (adjacent) {
            const before = placed();
            [tiles[blank], tiles[i]] = [tiles[i]!, tiles[blank]!];
            moves += 1;
            flash = { idx: blank, t: 0.16 };
            const after = placed();
            if (after > before) {
              score += 4 * (after - before);
              f.setScore(score);
            }
            if (after === N * N - 1) {
              score += 80 + Math.max(0, LIMIT - moves);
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
      }
      prevDown = down;
      if (flash.t > 0) flash.t -= f.dt;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(120,180,255,0.07)');

      for (let i = 0; i < N * N; i++) {
        const c = i % N;
        const r = Math.floor(i / N);
        const x = x0 + c * cell;
        const y = y0 + r * cell;
        const pad = cell * 0.06;
        const value = tiles[i]!;
        if (value === 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.16);
          ctx.fill();
          continue;
        }
        const active = flash.idx === i && flash.t > 0;
        ctx.fillStyle = home(i) ? 'rgba(232,182,76,0.85)' : active ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.09)';
        roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(232,182,76,0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
        text(
          ctx,
          String(value),
          x + cell / 2,
          y + cell / 2,
          Math.min(22, cell * 0.4),
          home(i) ? '#101010' : '#ffffff'
        );
      }

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `${LIMIT - moves} حركة`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
      text(ctx, 'رتّب الأرقام من 1 لـ15', w / 2, h - 14, 11, 'rgba(255,255,255,0.4)');
    }
  };
}
