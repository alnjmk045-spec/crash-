import { type ArcadeGame, paintBackdrop, roundRect, text, GOLD } from './types';

/**
 * GOLD SUDOKU — a fresh 9x9 every round, generated from the round seed.
 * Tap a square, then tap a digit. Three mistakes are allowed; the round ends
 * when the grid is solved or the mistakes run out.
 */
export function createSudoku(): ArcadeGame {
  const N = 9;
  let solution: number[] = [];
  let puzzle: number[] = [];
  let grid: number[] = [];
  let given: boolean[] = [];
  let selected = -1;
  let mistakes = 0;
  let cell = 34;
  let ox = 0;
  let oy = 0;
  let padY = 0;
  let padH = 0;
  let prevDown = false;
  let solved = false;
  let startT = 0;
  let elapsed = 0;

  const REMOVE = 44;
  const MAX_MISTAKES = 3;

  function build(f: Parameters<ArcadeGame['init']>[0]) {
    const base = Array.from({ length: N * N }, (_, i) => {
      const r = Math.floor(i / N);
      const c = i % N;
      return ((r * 3 + Math.floor(r / 3) + c) % N) + 1;
    });

    // Shuffle digits, then row bands and column stacks — still a valid grid.
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = digits.length - 1; i > 0; i--) {
      const j = Math.floor(f.rng() * (i + 1));
      [digits[i], digits[j]] = [digits[j], digits[i]];
    }
    const rows: number[] = [];
    for (let b = 0; b < 3; b++) {
      const band = [0, 1, 2].map((k) => b * 3 + k);
      for (let i = band.length - 1; i > 0; i--) {
        const j = Math.floor(f.rng() * (i + 1));
        [band[i], band[j]] = [band[j], band[i]];
      }
      rows.push(...band);
    }
    const cols: number[] = [];
    for (let b = 0; b < 3; b++) {
      const stack = [0, 1, 2].map((k) => b * 3 + k);
      for (let i = stack.length - 1; i > 0; i--) {
        const j = Math.floor(f.rng() * (i + 1));
        [stack[i], stack[j]] = [stack[j], stack[i]];
      }
      cols.push(...stack);
    }

    solution = Array.from({ length: N * N }, (_, i) => {
      const r = rows[Math.floor(i / N)];
      const c = cols[i % N];
      return digits[base[r * N + c] - 1];
    });

    puzzle = solution.slice();
    const holes = new Set<number>();
    while (holes.size < REMOVE) holes.add(Math.floor(f.rng() * N * N));
    holes.forEach((i) => (puzzle[i] = 0));

    grid = puzzle.slice();
    given = puzzle.map((v) => v !== 0);
  }

  function cellAt(x: number, y: number): number {
    if (x < ox || y < oy) return -1;
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (c < 0 || c >= N || r < 0 || r >= N) return -1;
    return r * N + c;
  }

  function padAt(x: number, y: number): number {
    if (y < padY || y > padY + padH) return -1;
    const w = cell * N;
    if (x < ox || x > ox + w) return -1;
    const idx = Math.floor(((x - ox) / w) * 9);
    return idx >= 0 && idx < 9 ? idx + 1 : -1;
  }

  return {
    init(f) {
      cell = Math.floor(Math.min(f.w * 0.94 / N, f.h * 0.72 / N));
      ox = Math.floor((f.w - cell * N) / 2);
      oy = Math.floor((f.h * 0.9 - cell * N) / 2);
      padH = Math.max(34, Math.min(46, f.h * 0.1));
      padY = oy + cell * N + 10;
      build(f);
      selected = -1;
      mistakes = 0;
      prevDown = false;
      solved = false;
      startT = f.t;
      elapsed = 0;
      f.setScore(0);
    },

    update(f) {
      elapsed = f.t - startT;
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const x = f.input.pointer.x;
        const y = f.input.pointer.y;
        const digit = padAt(x, y);
        if (digit > 0 && selected >= 0 && !given[selected] && grid[selected] === 0) {
          grid[selected] = digit;
          if (digit !== solution[selected]) {
            mistakes += 1;
            grid[selected] = 0;
          }
          if (grid.every((v, i) => v === solution[i])) {
            solved = true;
            const bonus = Math.max(200, 1000 - mistakes * 120 - Math.floor(elapsed) * 2);
            f.setScore(bonus);
            f.over();
            return;
          }
          if (mistakes >= MAX_MISTAKES) {
            f.setScore(0);
            f.over();
            return;
          }
        } else {
          const idx = cellAt(x, y);
          if (idx >= 0) selected = idx;
        }
      }
      prevDown = down;
      if (elapsed > 780) {
        f.over();
        return;
      }
      f.setScore(f.score);
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(120,150,255,0.07)');

      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      roundRect(ctx, ox - 4, oy - 4, cell * N + 8, cell * N + 8, 10);
      ctx.fill();

      for (let i = 0; i < N * N; i++) {
        const r = Math.floor(i / N);
        const c = i % N;
        const x = ox + c * cell;
        const y = oy + r * cell;
        if (i === selected) {
          ctx.fillStyle = 'rgba(232,182,76,0.18)';
          ctx.fillRect(x, y, cell, cell);
        }
        const v = grid[i];
        if (v) {
          text(ctx, String(v), x + cell / 2, y + cell / 2, cell * 0.52, given[i] ? '#ffffff' : GOLD);
        }
      }

      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= N; i++) {
        ctx.beginPath();
        ctx.moveTo(ox + i * cell, oy);
        ctx.lineTo(ox + i * cell, oy + cell * N);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ox, oy + i * cell);
        ctx.lineTo(ox + cell * N, oy + i * cell);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(232,182,76,0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(ox + i * cell * 3, oy);
        ctx.lineTo(ox + i * cell * 3, oy + cell * N);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ox, oy + i * cell * 3);
        ctx.lineTo(ox + cell * N, oy + i * cell * 3);
        ctx.stroke();
      }

      const w9 = cell * N;
      for (let d = 1; d <= 9; d++) {
        const bx = ox + ((d - 1) / 9) * w9;
        const bw = w9 / 9;
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        roundRect(ctx, bx + 2, padY, bw - 4, padH, 6);
        ctx.fill();
        text(ctx, String(d), bx + bw / 2, padY + padH / 2, Math.min(18, padH * 0.5), '#ffe6a8');
      }

      text(ctx, `أخطاء ${mistakes}/${MAX_MISTAKES}`, 14, 18, 11, mistakes ? '#fca5a5' : 'rgba(255,255,255,0.45)', 'left');
      text(ctx, solved ? 'حلّيتها!' : `${Math.floor(elapsed)}s`, w - 14, 18, 12, solved ? GOLD : 'rgba(255,255,255,0.45)', 'right');
    }
  };
}
