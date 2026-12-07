import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Hole = { up: boolean; until: number; kind: 'mole' | 'bomb' };

/**
 * GOLD MOLE — nine holes, one hammer. Tap a mole before it ducks back.
 * A bomb costs you a life; twenty-four pops end the round.
 */
export function createMoles(): ArcadeGame {
  const COLS = 3;
  const ROWS = 3;
  let cell = 70;
  let ox = 0;
  let oy = 0;
  let holes: Hole[] = [];
  let hits = 0;
  let bombs = 0;
  let lives = 3;
  let pops = 0;
  let spawnAt = 0.5;
  let prevDown = false;
  let hitFlash = { idx: -1, t: 0 };
  let clock = 0;

  const TOTAL = 24;

  function cellAt(px: number, py: number): number {
    if (px < ox || py < oy) return -1;
    const c = Math.floor((px - ox) / cell);
    const r = Math.floor((py - oy) / cell);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return -1;
    return r * COLS + c;
  }

  return {
    init(f) {
      cell = Math.floor(Math.min(f.w * 0.92 / COLS, f.h * 0.88 / ROWS));
      ox = Math.floor((f.w - cell * COLS) / 2);
      oy = Math.floor((f.h - cell * ROWS) / 2);
      holes = Array.from({ length: COLS * ROWS }, () => ({ up: false, until: 0, kind: 'mole' as const }));
      hits = 0;
      bombs = 0;
      lives = 3;
      pops = 0;
      spawnAt = 0.5;
      prevDown = false;
      hitFlash = { idx: -1, t: 0 };
      clock = 0;
      f.setScore(0);
    },

    update(f) {
      clock += f.dt;
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const idx = cellAt(f.input.pointer.x, f.input.pointer.y);
        if (idx >= 0) {
          const h = holes[idx];
          if (h.up) {
            h.up = false;
            h.until = 0;
            if (h.kind === 'bomb') {
              bombs += 1;
              lives -= 1;
              hitFlash = { idx, t: 0.18 };
            } else {
              hits += 1;
              f.setScore(hits * 10);
              hitFlash = { idx, t: 0.18 };
            }
          } else {
            hitFlash = { idx, t: 0.1 };
          }
        }
      }
      prevDown = down;
      if (hitFlash.t > 0) hitFlash.t -= f.dt;

      for (const h of holes) {
        if (h.up && clock >= h.until) {
          h.up = false;
        }
      }

      spawnAt -= f.dt;
      if (spawnAt <= 0 && pops < TOTAL) {
        const free = holes.map((h, i) => (h.up ? -1 : i)).filter((i) => i >= 0);
        if (free.length) {
          const idx = free[Math.floor(f.rng() * free.length)];
          const bomb = f.rng() < 0.22;
          holes[idx] = { up: true, until: clock + Math.max(0.6, 1.15 - pops * 0.02), kind: bomb ? 'bomb' : 'mole' };
          pops += 1;
        }
        spawnAt = Math.max(0.35, 0.72 - pops * 0.012);
      }

      if (lives <= 0 || (pops >= TOTAL && holes.every((h) => !h.up))) f.over();
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(255,200,120,0.07)');

      holes.forEach((hole, idx) => {
        const c = idx % COLS;
        const r = Math.floor(idx / COLS);
        const x = ox + c * cell;
        const y = oy + r * cell;
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        roundRect(ctx, x + 4, y + 4, cell - 8, cell - 8, 14);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(x + cell / 2, y + cell * 0.72, cell * 0.3, cell * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();

        if (hole.up) {
          const color = hole.kind === 'bomb' ? '#f87171' : '#e8b64c';
          glow(ctx, color, 18, () => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x + cell / 2, y + cell * 0.5, cell * 0.26, 0, Math.PI * 2);
            ctx.fill();
          });
          text(ctx, hole.kind === 'bomb' ? '💥' : '👑', x + cell / 2, y + cell * 0.5, cell * 0.3, '#0b0b0f');
        }
        if (hitFlash.idx === idx && hitFlash.t > 0) {
          ctx.fillStyle = 'rgba(232,182,76,0.25)';
          roundRect(ctx, x + 4, y + 4, cell - 8, cell - 8, 14);
          ctx.fill();
        }
      });

      text(ctx, `${hits * 10}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `قلوب ${Math.max(0, lives)}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
