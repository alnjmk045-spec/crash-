import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

const COLS = 7;
const ROWS = 6;
type Cell = 0 | 1 | 2;

function wins(b: Cell[], who: Cell): boolean {
  const at = (r: number, c: number) => (r < 0 || r >= ROWS || c < 0 || c >= COLS ? 0 : b[r * COLS + c]);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (at(r, c) !== who) continue;
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1]
      ]) {
        let n = 1;
        for (let k = 1; k < 4; k++) if (at(r + dr * k, c + dc * k) === who) n += 1;
        if (n >= 4) return true;
      }
    }
  }
  return false;
}

function dropRow(b: Cell[], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) if (!b[r * COLS + col]) return r;
  return -1;
}

function scoreBoard(b: Cell[], who: Cell): number {
  let total = 0;
  const at = (r: number, c: number) => (r < 0 || r >= ROWS || c < 0 || c >= COLS ? 0 : b[r * COLS + c]);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1]
      ]) {
        let mine = 0;
        let theirs = 0;
        for (let k = 0; k < 4; k++) {
          const v = at(r + dr * k, c + dc * k);
          if (v === who) mine += 1;
          else if (v) theirs += 1;
        }
        if (mine && !theirs) total += mine === 3 ? 24 : mine === 2 ? 6 : 1;
        if (theirs && !mine) total -= theirs === 3 ? 30 : theirs === 2 ? 8 : 1;
      }
    }
  }
  return total;
}

function search(b: Cell[], depth: number, who: Cell, maximising: boolean): number {
  if (wins(b, 1)) return -100000 - depth;
  if (wins(b, 2)) return 100000 + depth;
  if (depth === 0) return scoreBoard(b, 2);
  let best = maximising ? -Infinity : Infinity;
  for (let c = 0; c < COLS; c++) {
    const r = dropRow(b, c);
    if (r < 0) continue;
    b[r * COLS + c] = who;
    const value = search(b, depth - 1, who === 2 ? 1 : 2, !maximising);
    b[r * COLS + c] = 0;
    best = maximising ? Math.max(best, value) : Math.min(best, value);
  }
  return best;
}

/**
 * FOUR IN A ROW — drop a disc, line up four, beat the house engine.
 * Tap a column. A win pays 500, a full board 150.
 */
export function createConnect4(): ArcadeGame {
  let board: Cell[] = [];
  let cell = 50;
  let ox = 0;
  let oy = 0;
  let prevDown = false;
  let turn: 'you' | 'cpu' | 'done' = 'you';
  let think = 0;
  let result: 'win' | 'lose' | 'draw' | null = null;
  let placed = 0;

  return {
    init(f) {
      cell = Math.floor(Math.min(f.w * 0.94 / COLS, f.h * 0.84 / ROWS));
      ox = Math.floor((f.w - cell * COLS) / 2);
      oy = Math.floor((f.h - cell * ROWS) / 2) + 8;
      board = Array<Cell>(COLS * ROWS).fill(0);
      prevDown = false;
      turn = 'you';
      think = 0;
      result = null;
      placed = 0;
      f.setScore(0);
    },

    update(f) {
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown && turn === 'you') {
        const col = Math.floor((f.input.pointer.x - ox) / cell);
        if (col >= 0 && col < COLS) {
          const row = dropRow(board, col);
          if (row >= 0) {
            board[row * COLS + col] = 1;
            placed += 1;
            if (wins(board, 1)) {
              result = 'win';
              f.setScore(500);
              f.over();
              return;
            }
            if (placed >= COLS * ROWS) {
              result = 'draw';
              f.setScore(150);
              f.over();
              return;
            }
            turn = 'cpu';
            think = 0.4;
          }
        }
      }
      prevDown = down;

      if (turn === 'cpu') {
        think -= f.dt;
        if (think <= 0) {
          let bestCol = -1;
          let bestVal = -Infinity;
          const copy = board.slice();
          for (let c = 0; c < COLS; c++) {
            const r = dropRow(copy, c);
            if (r < 0) continue;
            copy[r * COLS + c] = 2;
            const v = search(copy, 4, 1, false) + (f.rng() - 0.5) * 4;
            copy[r * COLS + c] = 0;
            if (v > bestVal) {
              bestVal = v;
              bestCol = c;
            }
          }
          if (bestCol >= 0) {
            const r = dropRow(board, bestCol);
            board[r * COLS + bestCol] = 2;
            placed += 1;
          }
          if (wins(board, 2)) {
            result = 'lose';
            f.setScore(0);
            f.over();
            return;
          }
          if (placed >= COLS * ROWS) {
            result = 'draw';
            f.setScore(150);
            f.over();
            return;
          }
          turn = 'you';
        }
      }
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(127,209,224,0.07)');

      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      roundRect(ctx, ox - 6, oy - 6, cell * COLS + 12, cell * ROWS + 12, 16);
      ctx.fill();

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = ox + c * cell + cell / 2;
          const y = oy + r * cell + cell / 2;
          const v = board[r * COLS + c];
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.arc(x, y, cell * 0.36, 0, Math.PI * 2);
          ctx.fill();
          if (v) {
            const color = v === 1 ? GOLD : '#7fd1e0';
            glow(ctx, color, 12, () => {
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(x, y, cell * 0.32, 0, Math.PI * 2);
              ctx.fill();
            });
          }
        }
      }

      const label =
        result === 'win' ? 'أربعة! +500' : result === 'lose' ? 'البيت فاز' : result === 'draw' ? 'تعادل +150' : turn === 'you' ? 'دورك — اضغط عمود' : 'البيت يفكر…';
      text(ctx, label, w / 2, 16, 12, result === 'win' ? GOLD : 'rgba(255,255,255,0.55)');
    }
  };
}
