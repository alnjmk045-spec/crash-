import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Mark = 0 | 1 | 2;

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6]
];

function winner(b: Mark[]): Mark | null {
  for (const [a, c, d] of LINES) {
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  }
  return null;
}

/**
 * TIC TAC TOE GOLD — three in a row against the house.
 * The house plays sharp but not perfect; a win pays 300, a draw 120.
 */
export function createTicTacToe(): ArcadeGame {
  let board: Mark[] = [];
  let cell = 80;
  let ox = 0;
  let oy = 0;
  let prevDown = false;
  let turn: 'you' | 'cpu' | 'done' = 'you';
  let think = 0;
  let result: Mark | null = null;
  let moves = 0;

  function best(): number {
    // Win if possible, block if needed, otherwise centre / corner / side.
    for (const mark of [1, 2] as Mark[]) {
      for (const [a, b, c] of LINES) {
        const trio = [board[a], board[b], board[c]];
        const idx = [a, b, c];
        const filled = trio.filter((v) => v === mark).length;
        const empty = trio.filter((v) => v === 0).length;
        if (filled === 2 && empty === 1) return idx[trio.indexOf(0)];
      }
    }
    if (board[4] === 0) return 4;
    const corners = [0, 2, 6, 8].filter((i) => board[i] === 0);
    if (corners.length) return corners[0];
    const sides = [1, 3, 5, 7].filter((i) => board[i] === 0);
    return sides.length ? sides[0] : -1;
  }

  function finish(f: Parameters<ArcadeGame['init']>[0]) {
    turn = 'done';
    result = winner(board);
    if (result === 1) f.setScore(300);
    else if (result === null && board.every((v) => v !== 0)) f.setScore(120);
    else f.setScore(0);
    f.over();
  }

  return {
    init(f) {
      cell = Math.floor(Math.min(f.w * 0.9, f.h * 0.86) / 3);
      ox = Math.floor((f.w - cell * 3) / 2);
      oy = Math.floor((f.h - cell * 3) / 2) + 6;
      board = Array<Mark>(9).fill(0);
      prevDown = false;
      turn = 'you';
      think = 0;
      result = null;
      moves = 0;
      f.setScore(0);
    },

    update(f) {
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown && turn === 'you') {
        const c = Math.floor((f.input.pointer.x - ox) / cell);
        const r = Math.floor((f.input.pointer.y - oy) / cell);
        if (c >= 0 && c < 3 && r >= 0 && r < 3) {
          const idx = r * 3 + c;
          if (board[idx] === 0) {
            board[idx] = 1;
            moves += 1;
            turn = 'cpu';
            think = 0.35;
          }
        }
      }
      prevDown = down;

      if (turn === 'cpu') {
        think -= f.dt;
        if (think <= 0) {
          let pick = -1;
          if (f.rng() < 0.25) {
            const free = board.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
            pick = free[Math.floor(f.rng() * free.length)] ?? -1;
          } else {
            pick = best();
          }
          if (pick >= 0 && board[pick] === 0) {
            board[pick] = 2;
            moves += 1;
          }
          if (winner(board) || moves >= 9) finish(f);
          else turn = 'you';
        }
      }
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(167,139,250,0.07)');

      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      roundRect(ctx, ox - 6, oy - 6, cell * 3 + 12, cell * 3 + 12, 16);
      ctx.fill();

      ctx.strokeStyle = 'rgba(232,182,76,0.35)';
      ctx.lineWidth = 2;
      for (let i = 1; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(ox + i * cell, oy);
        ctx.lineTo(ox + i * cell, oy + cell * 3);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ox, oy + i * cell);
        ctx.lineTo(ox + cell * 3, oy + i * cell);
        ctx.stroke();
      }

      board.forEach((v, i) => {
        if (!v) return;
        const c = i % 3;
        const r = Math.floor(i / 3);
        const x = ox + c * cell + cell / 2;
        const y = oy + r * cell + cell / 2;
        const color = v === 1 ? GOLD : '#7fd1e0';
        glow(ctx, color, 16, () => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 6;
          ctx.beginPath();
          if (v === 1) {
            ctx.moveTo(x - cell * 0.22, y - cell * 0.22);
            ctx.lineTo(x + cell * 0.22, y + cell * 0.22);
            ctx.moveTo(x + cell * 0.22, y - cell * 0.22);
            ctx.lineTo(x - cell * 0.22, y + cell * 0.22);
          } else {
            ctx.arc(x, y, cell * 0.24, 0, Math.PI * 2);
          }
          ctx.stroke();
        });
      });

      const label = result === 1 ? 'فوز! +300' : result === 2 ? 'خسارة' : result === null && turn === 'done' ? 'تعادل +120' : turn === 'you' ? 'دورك' : 'البيت يلعب…';
      text(ctx, label, w / 2, 18, 13, result === 1 ? GOLD : 'rgba(255,255,255,0.55)');
    }
  };
}
