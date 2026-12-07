import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Dir = 'left' | 'right' | 'up' | 'down';

const COLORS: Record<number, string> = {
  2: '#3f3f46',
  4: '#52525b',
  8: '#f59e0b',
  16: '#f97316',
  32: '#ef4444',
  64: '#dc2626',
  128: '#eab308',
  256: '#e8b64c',
  512: '#fbbf24',
  1024: '#fcd34d',
  2048: '#fde68a'
};

/**
 * 2048 GOLD — slide the board, merge equal tiles, chase 2048.
 * Arrows/WASD, swipe, or the on-screen pad. The run ends when no move is left.
 */
export function createMerge(): ArcadeGame {
  const N = 4;
  let grid: number[][] = [];
  let cell = 60;
  let ox = 0;
  let oy = 0;
  let score = 0;
  let best = 0;
  let prev = { left: false, right: false, up: false, down: false };
  let drag: { x: number; y: number } | null = null;
  let moved = false;

  function spawn(f: Parameters<ArcadeGame['init']>[0]) {
    const free: { r: number; c: number }[] = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!grid[r][c]) free.push({ r, c });
    if (!free.length) return;
    const pick = free[Math.floor(f.rng() * free.length)];
    grid[pick.r][pick.c] = f.rng() < 0.9 ? 2 : 4;
  }

  function line(vals: number[]): { out: number[]; gained: number; changed: boolean } {
    const tight = vals.filter((v) => v !== 0);
    const out: number[] = [];
    let gained = 0;
    for (let i = 0; i < tight.length; i++) {
      if (i + 1 < tight.length && tight[i] === tight[i + 1]) {
        const merged = tight[i] * 2;
        out.push(merged);
        gained += merged;
        i += 1;
      } else {
        out.push(tight[i]);
      }
    }
    while (out.length < N) out.push(0);
    const changed = out.some((v, i) => v !== vals[i]);
    return { out, gained, changed };
  }

  function apply(dir: Dir, f: Parameters<ArcadeGame['init']>[0]) {
    let gained = 0;
    let changed = false;
    for (let i = 0; i < N; i++) {
      let vals: number[];
      if (dir === 'left') vals = grid[i].slice();
      else if (dir === 'right') vals = grid[i].slice().reverse();
      else if (dir === 'up') vals = grid.map((row) => row[i]);
      else vals = grid.map((row) => row[i]).reverse();

      const res = line(vals);
      gained += res.gained;
      changed = changed || res.changed;

      if (dir === 'left') grid[i] = res.out;
      else if (dir === 'right') grid[i] = res.out.slice().reverse();
      else if (dir === 'up') res.out.forEach((v, r) => (grid[r][i] = v));
      else res.out.slice().reverse().forEach((v, r) => (grid[r][i] = v));
    }
    if (!changed) return;
    score += gained;
    best = Math.max(best, ...grid.flat());
    f.setScore(score);
    spawn(f);
    if (!canMove()) f.over();
  }

  function canMove(): boolean {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!grid[r][c]) return true;
        if (c + 1 < N && grid[r][c] === grid[r][c + 1]) return true;
        if (r + 1 < N && grid[r][c] === grid[r + 1][c]) return true;
      }
    }
    return false;
  }

  return {
    init(f) {
      cell = Math.floor(Math.min(f.w * 0.9, f.h * 0.82) / N);
      ox = Math.floor((f.w - cell * N) / 2);
      oy = Math.floor((f.h - cell * N) / 2) + 4;
      grid = Array.from({ length: N }, () => Array<number>(N).fill(0));
      score = 0;
      best = 0;
      moved = false;
      drag = null;
      prev = { left: false, right: false, up: false, down: false };
      spawn(f);
      spawn(f);
      f.setScore(0);
    },

    update(f) {
      const i = f.input;
      if (i.left && !prev.left) apply('left', f);
      else if (i.right && !prev.right) apply('right', f);
      else if (i.up && !prev.up) apply('up', f);
      else if (i.down && !prev.down) apply('down', f);

      // Swipe: a drag of more than ~28px in one axis counts as a move.
      if (i.pointer.down) {
        if (!drag) drag = { x: i.pointer.x, y: i.pointer.y };
        const dx = i.pointer.x - drag.x;
        const dy = i.pointer.y - drag.y;
        if (Math.abs(dx) > 28 || Math.abs(dy) > 28) {
          if (Math.abs(dx) > Math.abs(dy)) apply(dx > 0 ? 'right' : 'left', f);
          else apply(dy > 0 ? 'down' : 'up', f);
          drag = { x: i.pointer.x, y: i.pointer.y };
        }
      } else {
        drag = null;
      }

      prev = { left: i.left, right: i.right, up: i.up, down: i.down };
      moved = moved || false;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(232,182,76,0.08)');
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      roundRect(ctx, ox - 6, oy - 6, cell * N + 12, cell * N + 12, 16);
      ctx.fill();

      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const v = grid[r][c];
          const x = ox + c * cell;
          const y = oy + r * cell;
          ctx.fillStyle = v ? COLORS[v] ?? '#fde68a' : 'rgba(255,255,255,0.045)';
          roundRect(ctx, x + 3, y + 3, cell - 6, cell - 6, 8);
          if (v >= 128) {
            glow(ctx, COLORS[v] ?? GOLD, 14, () => ctx.fill());
          } else {
            ctx.fill();
          }
          if (v) {
            const size = v >= 1024 ? cell * 0.3 : v >= 128 ? cell * 0.36 : cell * 0.42;
            text(ctx, String(v), x + cell / 2, y + cell / 2, size, v >= 8 ? '#0b0b0f' : '#e7e7ea');
          }
        }
      }

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `أعلى بلاطة ${best}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
