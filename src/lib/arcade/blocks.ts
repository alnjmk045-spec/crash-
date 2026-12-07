import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Shape = { cells: number[][]; color: string };

const SHAPES: Shape[] = [
  { cells: [[1, 1, 1, 1]], color: '#67e8f9' },
  { cells: [[1, 1], [1, 1]], color: '#facc15' },
  { cells: [[0, 1, 0], [1, 1, 1]], color: '#c084fc' },
  { cells: [[0, 1, 1], [1, 1, 0]], color: '#4ade80' },
  { cells: [[1, 1, 0], [0, 1, 1]], color: '#fb7185' },
  { cells: [[1, 0, 0], [1, 1, 1]], color: '#60a5fa' },
  { cells: [[0, 0, 1], [1, 1, 1]], color: '#fb923c' }
];

function rotate(m: number[][]): number[][] {
  return m[0].map((_, i) => m.map((row) => row[i]).reverse());
}

/**
 * GOLD BLOCKS — falling-block puzzle on a 10x20 well.
 * Left/right to move, up to rotate, down to drop faster, fire for a hard drop.
 * Every cleared line pays; the run ends when the stack reaches the roof.
 */
export function createBlocks(): ArcadeGame {
  const COLS = 10;
  const ROWS = 20;
  let cell = 20;
  let ox = 0;
  let oy = 0;
  let board: (string | null)[][] = [];
  let shape: Shape = SHAPES[0];
  let matrix: number[][] = [];
  let px = 3;
  let py = 0;
  let color = '#fff';
  let acc = 0;
  let lines = 0;
  let placed = 0;
  let prev = { left: false, right: false, up: false, down: false, fire: false };

  function emptyBoard() {
    board = Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null));
  }

  function collides(m: number[][], x: number, y: number): boolean {
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m[r].length; c++) {
        if (!m[r][c]) continue;
        const bx = x + c;
        const by = y + r;
        if (bx < 0 || bx >= COLS || by >= ROWS) return true;
        if (by >= 0 && board[by][bx]) return true;
      }
    }
    return false;
  }

  function spawn(f: Parameters<ArcadeGame['init']>[0]) {
    const pick = SHAPES[Math.floor(f.rng() * SHAPES.length)] ?? SHAPES[0];
    shape = pick;
    color = pick.color;
    matrix = pick.cells.map((r) => [...r]);
    px = Math.floor((COLS - matrix[0].length) / 2);
    py = 0;
    if (collides(matrix, px, py)) f.over();
  }

  function lock(f: Parameters<ArcadeGame['init']>[0]) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const by = py + r;
        const bx = px + c;
        if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) board[by][bx] = color;
      }
    }
    placed += 1;
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((v) => v !== null)) {
        board.splice(r, 1);
        board.unshift(Array<string | null>(COLS).fill(null));
        cleared += 1;
        r += 1;
      }
    }
    if (cleared > 0) {
      lines += cleared;
      f.setScore(lines * 100 + placed * 5);
    } else {
      f.setScore(lines * 100 + placed * 5);
    }
    spawn(f);
  }

  function dropInterval() {
    return Math.max(0.12, 0.62 - lines * 0.03);
  }

  return {
    init(f) {
      cell = Math.max(8, Math.floor(Math.min(f.w / (COLS + 2), f.h / (ROWS + 1))));
      ox = Math.floor((f.w - cell * COLS) / 2);
      oy = Math.floor((f.h - cell * ROWS) / 2);
      emptyBoard();
      acc = 0;
      lines = 0;
      placed = 0;
      prev = { left: false, right: false, up: false, down: false, fire: false };
      spawn(f);
      f.setScore(0);
    },

    update(f) {
      const i = f.input;
      if (i.left && !prev.left && !collides(matrix, px - 1, py)) px -= 1;
      if (i.right && !prev.right && !collides(matrix, px + 1, py)) px += 1;
      if (i.up && !prev.up) {
        const spun = rotate(matrix);
        for (const kick of [0, -1, 1, -2, 2]) {
          if (!collides(spun, px + kick, py)) {
            matrix = spun;
            px += kick;
            break;
          }
        }
      }
      if (i.fire && !prev.fire) {
        while (!collides(matrix, px, py + 1)) py += 1;
        lock(f);
      }
      prev = { left: i.left, right: i.right, up: i.up, down: i.down, fire: i.fire };
      if (f.input === undefined) return;

      acc += f.dt * (i.down ? 9 : 1);
      if (acc >= dropInterval()) {
        acc = 0;
        if (!collides(matrix, px, py + 1)) py += 1;
        else lock(f);
      }
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(120,180,255,0.07)');

      ctx.fillStyle = 'rgba(255,255,255,0.02)';
      roundRect(ctx, ox - 3, oy - 3, cell * COLS + 6, cell * ROWS + 6, 10);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      for (let c = 0; c <= COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(ox + c * cell, oy);
        ctx.lineTo(ox + c * cell, oy + ROWS * cell);
        ctx.stroke();
      }
      for (let r = 0; r <= ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(ox, oy + r * cell);
        ctx.lineTo(ox + COLS * cell, oy + r * cell);
        ctx.stroke();
      }

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const v = board[r][c];
          if (!v) continue;
          ctx.fillStyle = v;
          roundRect(ctx, ox + c * cell + 1, oy + r * cell + 1, cell - 2, cell - 2, 3);
          ctx.fill();
        }
      }

      if (matrix.length) {
        glow(ctx, color, 16, () => {
          ctx.fillStyle = color;
          for (let r = 0; r < matrix.length; r++) {
            for (let c = 0; c < matrix[r].length; c++) {
              if (!matrix[r][c]) continue;
              const by = py + r;
              if (by < 0) continue;
              roundRect(ctx, ox + (px + c) * cell + 1, oy + by * cell + 1, cell - 2, cell - 2, 3);
              ctx.fill();
            }
          }
        });
      }

      text(ctx, `${lines * 100 + placed * 5}`, w - 14, 22, 20, GOLD, 'right');
      text(ctx, `صفوف ${lines}`, 14, 22, 12, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
