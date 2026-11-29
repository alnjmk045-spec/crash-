import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Cell = { x: number; y: number };

/**
 * NEON SERPENT — modern snake.
 * Steer with the arrow keys or swipe/drag the pointer. Each fruit grows the
 * snake and speeds it up; hitting a wall or yourself ends the run.
 */
export function createSerpent(): ArcadeGame {
  const COLS = 24;
  const ROWS = 18;
  let cell = 20;
  let ox = 0;
  let oy = 0;
  let snake: Cell[] = [];
  let dir: Cell = { x: 1, y: 0 };
  let next: Cell = { x: 1, y: 0 };
  let food: Cell = { x: 5, y: 5 };
  let acc = 0;
  let step = 0.16;
  let eaten = 0;
  let lastPointer: { x: number; y: number } | null = null;

  function placeFood(f: Parameters<ArcadeGame['init']>[0]) {
    for (let i = 0; i < 200; i++) {
      const c = { x: Math.floor(f.rng() * COLS), y: Math.floor(f.rng() * ROWS) };
      if (!snake.some((s) => s.x === c.x && s.y === c.y)) {
        food = c;
        return;
      }
    }
  }

  return {
    init(f) {
      cell = Math.floor(Math.min(f.w / COLS, f.h / ROWS));
      ox = Math.floor((f.w - cell * COLS) / 2);
      oy = Math.floor((f.h - cell * ROWS) / 2);
      snake = [
        { x: 8, y: 9 },
        { x: 7, y: 9 },
        { x: 6, y: 9 }
      ];
      dir = { x: 1, y: 0 };
      next = { x: 1, y: 0 };
      acc = 0;
      step = 0.16;
      eaten = 0;
      lastPointer = null;
      placeFood(f);
      f.setScore(0);
    },

    update(f) {
      if (f.input.up && dir.y === 0) next = { x: 0, y: -1 };
      else if (f.input.down && dir.y === 0) next = { x: 0, y: 1 };
      else if (f.input.left && dir.x === 0) next = { x: -1, y: 0 };
      else if (f.input.right && dir.x === 0) next = { x: 1, y: 0 };

      if (f.input.pointer.down) {
        const p = { x: f.input.pointer.x, y: f.input.pointer.y };
        if (lastPointer) {
          const dx = p.x - lastPointer.x;
          const dy = p.y - lastPointer.y;
          if (Math.abs(dx) > 14 || Math.abs(dy) > 14) {
            if (Math.abs(dx) > Math.abs(dy)) {
              if (dx > 0 && dir.x === 0) next = { x: 1, y: 0 };
              if (dx < 0 && dir.x === 0) next = { x: -1, y: 0 };
            } else {
              if (dy > 0 && dir.y === 0) next = { x: 0, y: 1 };
              if (dy < 0 && dir.y === 0) next = { x: 0, y: -1 };
            }
            lastPointer = p;
          }
        } else {
          lastPointer = p;
        }
      } else {
        lastPointer = null;
      }

      acc += f.dt;
      if (acc < step) return;
      acc -= step;
      dir = next;

      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS) {
        f.over();
        return;
      }
      if (snake.some((s) => s.x === head.x && s.y === head.y)) {
        f.over();
        return;
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        eaten += 1;
        step = Math.max(0.06, 0.16 - eaten * 0.004);
        f.setScore(eaten * 15);
        placeFood(f);
      } else {
        snake.pop();
      }
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(120,255,180,0.08)');

      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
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

      glow(ctx, '#ff5c8a', 22, () => {
        ctx.fillStyle = '#ff8aa8';
        ctx.beginPath();
        ctx.arc(ox + food.x * cell + cell / 2, oy + food.y * cell + cell / 2, cell * 0.32, 0, Math.PI * 2);
        ctx.fill();
      });

      snake.forEach((s, i) => {
        const alpha = 1 - i / (snake.length + 6);
        glow(ctx, i === 0 ? GOLD : '#7fe0b0', i === 0 ? 20 : 8, () => {
          ctx.fillStyle = i === 0 ? '#ffe6a8' : `rgba(127,224,176,${0.35 + alpha * 0.6})`;
          roundRect(ctx, ox + s.x * cell + 1.5, oy + s.y * cell + 1.5, cell - 3, cell - 3, 5);
          ctx.fill();
        });
      });

      text(ctx, `${eaten * 15}`, w - 22, 30, 26, GOLD, 'right');
      text(ctx, `الطول ${snake.length}`, 22, 30, 14, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
