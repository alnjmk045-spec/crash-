import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Obstacle = { x: number; y: number; w: number; h: number; flying: boolean; passed: boolean };

/**
 * NEON RUNNER — endless side-scroller.
 * Jump over ground blocks, slide under flying drones. Speed ramps up forever,
 * so the only way to score is to stay alive.
 */
export function createRunner(): ArcadeGame {
  let py = 0; // player top
  let vy = 0;
  let sliding = 0;
  let onGround = true;
  let speed = 320;
  let distance = 0;
  let spawnIn = 0.9;
  let obstacles: Obstacle[] = [];
  let groundY = 0;
  let stars: { x: number; y: number; r: number; s: number }[] = [];
  const PH = 54;

  function jump() {
    if (onGround) {
      vy = -720;
      onGround = false;
    }
  }

  return {
    init(f) {
      groundY = f.h - 54;
      py = groundY - PH;
      vy = 0;
      speed = 320;
      distance = 0;
      spawnIn = 0.9;
      obstacles = [];
      stars = Array.from({ length: 60 }, () => ({
        x: f.rng() * f.w,
        y: f.rng() * f.h * 0.7,
        r: 0.6 + f.rng() * 1.6,
        s: 12 + f.rng() * 50
      }));
    },

    update(f) {
      const dt = f.dt;
      speed = Math.min(320 + f.t * 22, 900);
      distance += speed * dt;

      const wantJump = f.input.up || f.input.fire || f.input.pointer.down;
      if (wantJump) jump();
      sliding = f.input.down ? 0.55 : Math.max(0, sliding - dt);

      vy += 2100 * dt;
      py += vy * dt;
      const ph = sliding > 0 ? 30 : PH;
      const floor = groundY - ph;
      if (py >= floor) {
        py = floor;
        vy = 0;
        onGround = true;
      } else {
        onGround = false;
      }

      spawnIn -= dt;
      if (spawnIn <= 0) {
        const flying = f.rng() < 0.35;
        const w = flying ? 46 : 30 + f.rng() * 26;
        const h = flying ? 26 : 34 + f.rng() * 26;
        obstacles.push({
          x: f.w + 40,
          y: flying ? groundY - 118 - f.rng() * 20 : groundY - h,
          w,
          h,
          flying,
          passed: false
        });
        spawnIn = Math.max(0.42, 0.95 - f.t * 0.02) * (0.7 + f.rng() * 0.8);
      }

      const px = 90;
      const pw = 34;

      for (const o of obstacles) {
        o.x -= speed * dt;
        if (!o.passed && o.x + o.w < px) {
          o.passed = true;
        }
        const hit = px < o.x + o.w && px + pw > o.x && py < o.y + o.h && py + ph > o.y;
        if (hit) {
          f.over();
          return;
        }
      }
      obstacles = obstacles.filter((o) => o.x + o.w > -60);
      f.setScore(Math.floor(distance / 10));
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(232,182,76,0.10)');

      for (const s of stars) {
        s.x -= s.s * f.dt;
        if (s.x < -4) s.x = w + 4;
        ctx.fillStyle = `rgba(255,255,255,${0.12 + s.r / 6})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const gg = ctx.createLinearGradient(0, groundY, 0, h);
      gg.addColorStop(0, 'rgba(232,182,76,0.22)');
      gg.addColorStop(1, 'rgba(232,182,76,0.02)');
      ctx.fillStyle = gg;
      ctx.fillRect(0, groundY, w, h - groundY);
      glow(ctx, GOLD, 18, () => {
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, groundY + 1);
        ctx.lineTo(w, groundY + 1);
        ctx.stroke();
      });

      for (const o of obstacles) {
        glow(ctx, o.flying ? '#ff5c8a' : GOLD, 16, () => {
          ctx.fillStyle = o.flying ? 'rgba(255,92,138,0.85)' : 'rgba(232,182,76,0.9)';
          roundRect(ctx, o.x, o.y, o.w, o.h, 6);
          ctx.fill();
        });
      }

      const ph = sliding > 0 ? 30 : PH;
      glow(ctx, '#7fd1e0', 22, () => {
        ctx.fillStyle = '#dff7ff';
        roundRect(ctx, 90, py, 34, ph, 8);
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(7,8,12,0.85)';
      roundRect(ctx, 104, py + 10, 10, 8, 3);
      ctx.fill();

      text(ctx, `${Math.floor(distance / 10)}`, w - 24, 34, 30, GOLD, 'right');
      text(ctx, `${Math.round(speed)} px/s`, w - 24, 62, 12, 'rgba(255,255,255,0.35)', 'right');
    }
  };
}
