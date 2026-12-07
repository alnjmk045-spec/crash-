import { type ArcadeGame, glow, paintBackdrop, text, GOLD } from './types';

type Balloon = { x: number; y: number; r: number; speed: number; hue: number; bomb: boolean; wob: number };

/**
 * BALLOON BURST — balloons float up, tap to pop. Red bombs cost a life.
 * Thirty balloons end the round; three bombs end it early.
 */
export function createBalloons(): ArcadeGame {
  let balloons: Balloon[] = [];
  let pops = 0;
  let lives = 3;
  let spawned = 0;
  let spawnAt = 0.4;
  let prevDown = false;
  let clock = 0;
  let burst = { x: 0, y: 0, t: 0 };

  const TOTAL = 30;

  return {
    init(f) {
      balloons = [];
      pops = 0;
      lives = 3;
      spawned = 0;
      spawnAt = 0.4;
      prevDown = false;
      clock = 0;
      burst = { x: 0, y: 0, t: 0 };
      f.setScore(0);
    },

    update(f) {
      clock += f.dt;
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const x = f.input.pointer.x;
        const y = f.input.pointer.y;
        for (let i = balloons.length - 1; i >= 0; i--) {
          const b = balloons[i];
          if (Math.hypot(b.x - x, b.y - y) <= b.r + 10) {
            balloons.splice(i, 1);
            if (b.bomb) {
              lives -= 1;
            } else {
              pops += 1;
              f.setScore(pops * 10);
            }
            burst = { x: b.x, y: b.y, t: 0.22 };
            break;
          }
        }
      }
      prevDown = down;
      if (burst.t > 0) burst.t -= f.dt;

      for (const b of balloons) {
        b.y -= b.speed * f.dt;
        b.x += Math.sin(clock * 2 + b.wob) * 18 * f.dt;
      }
      const escaped = balloons.filter((b) => b.y + b.r < 0).length;
      balloons = balloons.filter((b) => b.y + b.r >= 0);
      if (escaped > 0) lives -= 0;

      spawnAt -= f.dt;
      if (spawnAt <= 0 && spawned < TOTAL) {
        const r = Math.max(16, Math.min(28, f.w * 0.05));
        balloons.push({
          x: r + 12 + f.rng() * (f.w - r * 2 - 24),
          y: f.h + r,
          r,
          speed: 62 + f.rng() * 55 + spawned * 1.6,
          hue: Math.floor(f.rng() * 6),
          bomb: f.rng() < 0.18,
          wob: f.rng() * 6.28
        });
        spawned += 1;
        spawnAt = Math.max(0.3, 0.72 - spawned * 0.01);
      }

      if (lives <= 0 || (spawned >= TOTAL && balloons.length === 0)) f.over();
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(255,140,180,0.06)');
      const palette = ['#e8b64c', '#7fd1e0', '#c084fc', '#4ade80', '#fbbf24', '#fb7185'];

      for (const b of balloons) {
        const color = b.bomb ? '#ef4444' : palette[b.hue % palette.length];
        glow(ctx, color, 16, () => {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, b.r * 0.86, b.r, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y + b.r);
        ctx.lineTo(b.x + Math.sin(clock * 3 + b.wob) * 5, b.y + b.r + 14);
        ctx.stroke();
        if (b.bomb) text(ctx, '✸', b.x, b.y, b.r, '#1a0505');
      }

      if (burst.t > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${burst.t * 3})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(burst.x, burst.y, 30 * (1.2 - burst.t), 0, Math.PI * 2);
        ctx.stroke();
      }

      text(ctx, `${pops * 10}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `قلوب ${Math.max(0, lives)}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
