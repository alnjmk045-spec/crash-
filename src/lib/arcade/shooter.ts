import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Bullet = { x: number; y: number; vy: number };
type Enemy = { x: number; y: number; w: number; h: number; hp: number; vy: number; drift: number; seed: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number };

/**
 * VOID STRIKE — vertical space shooter.
 * Move with the pointer or arrow keys, hold fire to shoot. Enemies spawn in
 * waves and get faster; every kill is worth points, losing all lives ends it.
 */
export function createShooter(): ArcadeGame {
  let px = 0;
  let py = 0;
  let cooldown = 0;
  let bullets: Bullet[] = [];
  let enemies: Enemy[] = [];
  let sparks: Spark[] = [];
  let spawnIn = 0.8;
  let kills = 0;
  let lives = 3;
  let hurt = 0;

  return {
    init(f) {
      px = f.w / 2;
      py = f.h - 70;
      bullets = [];
      enemies = [];
      sparks = [];
      spawnIn = 0.8;
      kills = 0;
      lives = 3;
      hurt = 0;
      cooldown = 0;
    },

    update(f) {
      const dt = f.dt;
      const speed = 430;
      if (f.input.pointer.down) {
        px += (f.input.pointer.x - px) * Math.min(1, dt * 14);
        py += (f.input.pointer.y - py) * Math.min(1, dt * 14);
      }
      if (f.input.left) px -= speed * dt;
      if (f.input.right) px += speed * dt;
      if (f.input.up) py -= speed * dt;
      if (f.input.down) py += speed * dt;
      px = Math.max(26, Math.min(f.w - 26, px));
      py = Math.max(f.h * 0.45, Math.min(f.h - 34, py));

      cooldown -= dt;
      const firing = f.input.fire || f.input.pointer.down;
      if (firing && cooldown <= 0) {
        bullets.push({ x: px - 4, y: py - 18, vy: -720 });
        bullets.push({ x: px + 4, y: py - 18, vy: -720 });
        cooldown = 0.14;
      }

      for (const b of bullets) b.y += b.vy * dt;
      bullets = bullets.filter((b) => b.y > -20);

      spawnIn -= dt;
      if (spawnIn <= 0) {
        const count = 1 + Math.floor(f.rng() * 2) + Math.floor(f.t / 18);
        for (let i = 0; i < Math.min(count, 4); i++) {
          const w = 30 + f.rng() * 14;
          enemies.push({
            x: 30 + f.rng() * Math.max(10, f.w - 60 - w),
            y: -40 - f.rng() * 60,
            w,
            h: w * 0.85,
            hp: 1 + Math.floor(f.t / 25),
            vy: 70 + f.t * 2.4 + f.rng() * 40,
            drift: (f.rng() - 0.5) * 90,
            seed: f.rng() * 6.28
          });
        }
        spawnIn = Math.max(0.55, 1.5 - f.t * 0.02);
      }

      for (const e of enemies) {
        e.y += e.vy * dt;
        e.x += Math.sin(f.t * 1.6 + e.seed) * e.drift * dt;
        e.x = Math.max(6, Math.min(f.w - e.w - 6, e.x));
        if (e.y > f.h + 40) {
          e.y = -999;
          lives -= 1;
          hurt = 0.4;
          if (lives <= 0) {
            f.over();
            return;
          }
        }
      }

      for (const b of bullets) {
        for (const e of enemies) {
          if (e.y < -100) continue;
          if (b.x > e.x && b.x < e.x + e.w && b.y > e.y && b.y < e.y + e.h) {
            e.hp -= 1;
            b.y = -999;
            for (let i = 0; i < 6; i++) {
              sparks.push({
                x: b.x,
                y: b.y,
                vx: (f.rng() - 0.5) * 220,
                vy: (f.rng() - 0.5) * 220,
                life: 0.4
              });
            }
            if (e.hp <= 0) {
              e.y = -999;
              kills += 1;
              f.setScore(kills * 12);
            }
          }
        }
      }
      bullets = bullets.filter((b) => b.y > -20);
      enemies = enemies.filter((e) => e.y < f.h + 60);

      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
      }
      sparks = sparks.filter((s) => s.life > 0);
      hurt = Math.max(0, hurt - dt);
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(127,209,224,0.10)');

      for (const s of sparks) {
        ctx.fillStyle = `rgba(255,214,120,${Math.max(0, s.life * 2)})`;
        ctx.fillRect(s.x, s.y, 2, 2);
      }

      for (const b of bullets) {
        glow(ctx, '#7fd1e0', 12, () => {
          ctx.fillStyle = '#bff3ff';
          ctx.fillRect(b.x - 1.5, b.y - 12, 3, 14);
        });
      }

      for (const e of enemies) {
        if (e.y < -100) continue;
        glow(ctx, '#ff5c8a', 16, () => {
          ctx.fillStyle = 'rgba(255,92,138,0.9)';
          ctx.beginPath();
          ctx.moveTo(e.x + e.w / 2, e.y + e.h);
          ctx.lineTo(e.x, e.y);
          ctx.lineTo(e.x + e.w, e.y);
          ctx.closePath();
          ctx.fill();
        });
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(e.x + e.w / 2 - 2, e.y + 6, 4, 4);
      }

      glow(ctx, hurt > 0 ? '#ff5c8a' : GOLD, 24, () => {
        ctx.fillStyle = hurt > 0 ? '#ff8aa8' : '#ffe6a8';
        ctx.beginPath();
        ctx.moveTo(px, py - 22);
        ctx.lineTo(px - 16, py + 14);
        ctx.lineTo(px, py + 6);
        ctx.lineTo(px + 16, py + 14);
        ctx.closePath();
        ctx.fill();
      });

      text(ctx, `${kills * 12}`, w - 22, 32, 28, GOLD, 'right');
      for (let i = 0; i < lives; i++) {
        ctx.fillStyle = '#ff8aa8';
        roundRect(ctx, 20 + i * 18, 24, 12, 12, 3);
        ctx.fill();
      }
    }
  };
}
