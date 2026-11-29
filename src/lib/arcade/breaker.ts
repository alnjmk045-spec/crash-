import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Brick = { x: number; y: number; w: number; h: number; hp: number; hue: number; alive: boolean };

/**
 * NEON BREAKER — brick breaker.
 * Steer the paddle with the pointer or arrow keys and keep the ball alive.
 * Every brick is points; clearing the board rebuilds it faster.
 */
export function createBreaker(): ArcadeGame {
  let paddle = { x: 0, w: 110, y: 0 };
  let ball = { x: 0, y: 0, vx: 0, vy: 0, r: 7 };
  let bricks: Brick[] = [];
  let lives = 3;
  let hits = 0;
  let level = 1;
  let launched = false;

  function buildBoard(f: Parameters<ArcadeGame['init']>[0]) {
    bricks = [];
    const cols = Math.max(6, Math.min(9, Math.floor(f.w / 76)));
    const rows = 4 + Math.min(level, 3);
    const pad = 8;
    const bw = (f.w - pad * (cols + 1)) / cols;
    const bh = 22;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        bricks.push({
          x: pad + c * (bw + pad),
          y: 70 + r * (bh + pad),
          w: bw,
          h: bh,
          hp: r < 1 ? 2 : 1,
          hue: 40 + r * 26,
          alive: true
        });
      }
    }
  }

  function resetBall(f: Parameters<ArcadeGame['init']>[0]) {
    ball = { x: paddle.x + paddle.w / 2, y: paddle.y - 14, vx: 0, vy: 0, r: 7 };
    launched = false;
  }

  return {
    init(f) {
      paddle = { x: f.w / 2 - 55, w: 110, y: f.h - 46 };
      level = 1;
      lives = 3;
      hits = 0;
      buildBoard(f);
      resetBall(f);
      f.setScore(0);
    },

    update(f) {
      const dt = f.dt;
      const target = f.input.pointer.down
        ? f.input.pointer.x - paddle.w / 2
        : f.input.left
          ? paddle.x - 520 * dt
          : f.input.right
            ? paddle.x + 520 * dt
            : paddle.x;
      paddle.x = Math.max(8, Math.min(f.w - paddle.w - 8, target));
      paddle.y = f.h - 46;

      if (!launched) {
        ball.x = paddle.x + paddle.w / 2;
        ball.y = paddle.y - 14;
        if (f.input.fire || f.input.pointer.down) {
          const angle = (-60 + f.rng() * 60) * (Math.PI / 180);
          const speed = 380 + level * 30;
          ball.vx = Math.sin(angle) * speed;
          ball.vy = -Math.abs(Math.cos(angle) * speed);
          launched = true;
        }
        return;
      }

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      if (ball.x - ball.r < 0) {
        ball.x = ball.r;
        ball.vx = Math.abs(ball.vx);
      }
      if (ball.x + ball.r > f.w) {
        ball.x = f.w - ball.r;
        ball.vx = -Math.abs(ball.vx);
      }
      if (ball.y - ball.r < 0) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy);
      }

      // paddle
      if (
        ball.vy > 0 &&
        ball.y + ball.r >= paddle.y &&
        ball.y - ball.r <= paddle.y + 14 &&
        ball.x >= paddle.x - 6 &&
        ball.x <= paddle.x + paddle.w + 6
      ) {
        const rel = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
        const speed = Math.hypot(ball.vx, ball.vy) * 1.01;
        const angle = rel * 1.05;
        ball.vx = Math.sin(angle) * speed;
        ball.vy = -Math.abs(Math.cos(angle) * speed);
        ball.y = paddle.y - ball.r - 1;
      }

      if (ball.y - ball.r > f.h) {
        lives -= 1;
        if (lives <= 0) {
          f.over();
          return;
        }
        resetBall(f);
        return;
      }

      for (const b of bricks) {
        if (!b.alive) continue;
        if (
          ball.x + ball.r > b.x &&
          ball.x - ball.r < b.x + b.w &&
          ball.y + ball.r > b.y &&
          ball.y - ball.r < b.y + b.h
        ) {
          b.hp -= 1;
          if (b.hp <= 0) {
            b.alive = false;
            hits += 1;
            f.setScore(hits * 8);
          }
          // simple axis resolution
          const overlapX = Math.min(ball.x + ball.r - b.x, b.x + b.w - (ball.x - ball.r));
          const overlapY = Math.min(ball.y + ball.r - b.y, b.y + b.h - (ball.y - ball.r));
          if (overlapX < overlapY) ball.vx = -ball.vx;
          else ball.vy = -ball.vy;
          break;
        }
      }

      if (bricks.every((b) => !b.alive)) {
        level += 1;
        buildBoard(f);
        resetBall(f);
      }
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(232,182,76,0.09)');

      for (const b of bricks) {
        if (!b.alive) continue;
        glow(ctx, `hsl(${b.hue}, 85%, 60%)`, 12, () => {
          const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
          g.addColorStop(0, `hsl(${b.hue}, 88%, ${b.hp > 1 ? 68 : 56}%)`);
          g.addColorStop(1, `hsl(${b.hue}, 70%, 38%)`);
          ctx.fillStyle = g;
          roundRect(ctx, b.x, b.y, b.w, b.h, 4);
          ctx.fill();
        });
      }

      glow(ctx, '#7fd1e0', 22, () => {
        ctx.fillStyle = '#dff7ff';
        roundRect(ctx, paddle.x, paddle.y, paddle.w, 12, 6);
        ctx.fill();
      });

      glow(ctx, GOLD, 26, () => {
        ctx.fillStyle = '#ffe6a8';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
      });

      text(ctx, `${hits * 8}`, w - 22, 30, 26, GOLD, 'right');
      text(ctx, `المستوى ${level}`, 22, 30, 14, 'rgba(255,255,255,0.45)', 'left');
      for (let i = 0; i < lives; i++) {
        ctx.fillStyle = '#ff8aa8';
        roundRect(ctx, 22 + i * 16, 46, 10, 10, 3);
        ctx.fill();
      }
      if (!launched) text(ctx, 'اضغط للبدء', w / 2, paddle.y - 60, 16, 'rgba(255,255,255,0.5)');
    }
  };
}
