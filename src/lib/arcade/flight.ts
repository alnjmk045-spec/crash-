import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Pipe = { x: number; gap: number; scored: boolean };

/**
 * GOLD FLIGHT — one tap keeps the bird up. Fly through the gaps; a hit ends it.
 * Tap the screen, click, or press space.
 */
export function createFlappy(): ArcadeGame {
  let birdY = 0;
  let vel = 0;
  let pipes: Pipe[] = [];
  let spawnAt = 0;
  let passed = 0;
  let prevFire = false;
  let hue = 0;

  const GRAVITY = 1000;
  const FLAP = -330;
  const BIRD_R = 13;

  function spawnPipe(f: Parameters<ArcadeGame['init']>[0]) {
    const gap = 0.38;
    const margin = 0.2;
    pipes.push({ x: f.w + 40, gap: margin + f.rng() * (1 - margin * 2 - gap) + gap / 2, scored: false });
  }

  return {
    init(f) {
      birdY = f.h * 0.45;
      vel = 0;
      pipes = [];
      spawnAt = 0.9;
      passed = 0;
      prevFire = false;
      hue = 0;
      f.setScore(0);
    },

    update(f) {
      const flap = f.input.fire || (f.input.pointer.down && !prevFire) || f.input.up;
      if (flap && !prevFire) vel = FLAP;
      prevFire = flap;

      vel += GRAVITY * f.dt;
      birdY += vel * f.dt;

      const speed = 150 + passed * 4;
      for (const p of pipes) p.x -= speed * f.dt;

      spawnAt -= f.dt;
      if (spawnAt <= 0) {
        spawnPipe(f);
        spawnAt = Math.max(0.95, 1.5 - passed * 0.02);
      }

      pipes = pipes.filter((p) => p.x > -60);

      const bx = f.w * 0.28;
      const gapH = f.h * 0.38;
      for (const p of pipes) {
        const topEnd = p.gap * f.h - gapH / 2;
        const botStart = p.gap * f.h + gapH / 2;
        const withinX = bx + BIRD_R > p.x && bx - BIRD_R < p.x + 52;
        if (withinX && (birdY - BIRD_R < topEnd || birdY + BIRD_R > botStart)) {
          f.over();
          return;
        }
        if (!p.scored && p.x + 52 < bx) {
          p.scored = true;
          passed += 1;
          f.setScore(passed * 20);
        }
      }

      if (birdY - BIRD_R < 0) {
        birdY = BIRD_R;
        vel = 0;
      }
      if (birdY + BIRD_R > f.h) {
        f.over();
      }
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(120,200,255,0.08)');

      const gapH = h * 0.34;
      for (const p of pipes) {
        const topEnd = p.gap * h - gapH / 2;
        const botStart = p.gap * h + gapH / 2;
        glow(ctx, GOLD, 18, () => {
          ctx.fillStyle = 'rgba(232,182,76,0.85)';
          roundRect(ctx, p.x, 0, 52, topEnd, 8);
          ctx.fill();
          roundRect(ctx, p.x, botStart, 52, h - botStart, 8);
          ctx.fill();
        });
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(p.x + 6, topEnd - 12, 40, 12);
        ctx.fillRect(p.x + 6, botStart, 40, 12);
      }

      const bx = w * 0.28;
      glow(ctx, '#ffe6a8', 20, () => {
        ctx.fillStyle = '#ffe6a8';
        ctx.beginPath();
        ctx.arc(bx, birdY, BIRD_R, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#0b0b0f';
      ctx.beginPath();
      ctx.arc(bx + 4, birdY - 3, 2.4, 0, Math.PI * 2);
      ctx.fill();

      text(ctx, `${passed * 20}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `${passed} بوابة`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
