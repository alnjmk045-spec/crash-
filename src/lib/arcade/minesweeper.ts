import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

const COLS = 9;
const ROWS = 9;
const MINES = 10;

type Cell = { mine: boolean; open: boolean; flag: boolean; near: number };

/**
 * GOLD MINES — clear the field without touching a mine.
 * Tap to open a square, tap the flag button to mark one. Ten mines, 81 squares.
 */
export function createMinesweeper(): ArcadeGame {
  let cells: Cell[] = [];
  let cell = 30;
  let ox = 0;
  let oy = 0;
  let flagMode = false;
  let opened = 0;
  let flags = 0;
  let prevDown = false;
  let dead = false;
  let won = false;
  let button = { x: 0, y: 0, w: 0, h: 0 };

  function neighbours(i: number): number[] {
    const r = Math.floor(i / COLS);
    const c = i % COLS;
    const out: number[] = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS) out.push(rr * COLS + cc);
      }
    }
    return out;
  }

  function open(i: number, f: Parameters<ArcadeGame['init']>[0]) {
    const stack = [i];
    while (stack.length) {
      const idx = stack.pop() as number;
      const c = cells[idx];
      if (c.open || c.flag) continue;
      c.open = true;
      opened += 1;
      if (c.mine) {
        dead = true;
        f.over();
        return;
      }
      if (c.near === 0) {
        for (const n of neighbours(idx)) if (!cells[n].open) stack.push(n);
      }
    }
    f.setScore(opened * 10);
    if (opened >= COLS * ROWS - MINES) {
      won = true;
      f.setScore(opened * 10 + 200);
      f.over();
    }
  }

  return {
    init(f) {
      cell = Math.floor(Math.min(f.w * 0.94 / COLS, (f.h - 44) / ROWS));
      ox = Math.floor((f.w - cell * COLS) / 2);
      oy = 40;
      button = { x: f.w - 92, y: 6, w: 86, h: 26 };
      cells = Array.from({ length: COLS * ROWS }, () => ({ mine: false, open: false, flag: false, near: 0 }));
      let placed = 0;
      while (placed < MINES) {
        const idx = Math.floor(f.rng() * cells.length);
        if (cells[idx].mine) continue;
        cells[idx].mine = true;
        placed += 1;
      }
      cells.forEach((c, i) => {
        c.near = neighbours(i).filter((n) => cells[n].mine).length;
      });
      flagMode = false;
      opened = 0;
      flags = 0;
      prevDown = false;
      dead = false;
      won = false;
      f.setScore(0);
    },

    update(f) {
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const px = f.input.pointer.x;
        const py = f.input.pointer.y;
        if (px >= button.x && px <= button.x + button.w && py >= button.y && py <= button.y + button.h) {
          flagMode = !flagMode;
        } else {
          const c = Math.floor((px - ox) / cell);
          const r = Math.floor((py - oy) / cell);
          if (c >= 0 && c < COLS && r >= 0 && r < ROWS) {
            const idx = r * COLS + c;
            const target = cells[idx];
            if (flagMode) {
              if (!target.open) {
                target.flag = !target.flag;
                flags += target.flag ? 1 : -1;
              }
            } else if (!target.open && !target.flag) {
              open(idx, f);
            }
          }
        }
      }
      prevDown = down;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(120,255,180,0.06)');

      ctx.fillStyle = flagMode ? 'rgba(232,182,76,0.85)' : 'rgba(255,255,255,0.1)';
      roundRect(ctx, button.x, button.y, button.w, button.h, 8);
      ctx.fill();
      text(ctx, flagMode ? '🚩 وضع العلم' : 'وضع الفتح', button.x + button.w / 2, button.y + button.h / 2, 11, flagMode ? '#0b0b0f' : 'rgba(255,255,255,0.7)');

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cellData = cells[r * COLS + c];
          const x = ox + c * cell;
          const y = oy + r * cell;
          if (cellData.open) {
            ctx.fillStyle = cellData.mine ? 'rgba(239,68,68,0.8)' : 'rgba(255,255,255,0.07)';
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
            if (cellData.mine) {
              text(ctx, '💥', x + cell / 2, y + cell / 2, cell * 0.55);
            } else if (cellData.near > 0) {
              const colors = ['', '#7fd1e0', '#4ade80', '#fbbf24', '#fb923c', '#f87171', '#e879f9', '#fff', '#94a3b8'];
              text(ctx, String(cellData.near), x + cell / 2, y + cell / 2, cell * 0.5, colors[cellData.near]);
            }
          } else {
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            roundRect(ctx, x + 1.5, y + 1.5, cell - 3, cell - 3, 4);
            ctx.fill();
            if (cellData.flag) text(ctx, '🚩', x + cell / 2, y + cell / 2, cell * 0.55);
          }
        }
      }

      if (won) text(ctx, 'كسبت! +200', w / 2, h - 12, 14, GOLD);
      else if (dead) text(ctx, 'لغم!', w / 2, h - 12, 14, '#f87171');
      text(ctx, `${opened * 10}`, w - 14, 20, 16, GOLD, 'right');
      text(ctx, `🚩 ${flags}/${MINES}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
      glow(ctx, 'transparent', 0, () => ctx.fill());
    }
  };
}
