import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Rock = { x: number; y: number; vy: number; r: number; spin: number };

/**
 * GOLD DODGE — steer the ship with your finger and let the rocks fall past.
 * Every rock that gets by pays five. Three hits and the run is over.
 */
export function createDodge(): ArcadeGame {
  let shipX = 0;
  let shipY = 0;
  let rocks: Rock[] = [];
  let lives = 3;
  let invuln = 0;
  let spawnAt = 0.4;
  let clock = 0;
  let dodged = 0;
  let score = 0;
  let flash = 0;

  const HALF_W = 15;

  return {
    init(f) {
      shipX = f.w / 2;
      shipY = f.h - Math.max(54, f.h * 0.12);
      rocks = [];
      lives = 3;
      invuln = 0;
      spawnAt = 0.4;
      clock = 0;
      dodged = 0;
      score = 0;
      flash = 0;
      f.setScore(0);
    },

    update(f) {
      clock += f.dt;
      if (invuln > 0) invuln -= f.dt;
      if (flash > 0) flash -= f.dt;

      if (f.input.pointer.x > 0) shipX = f.input.pointer.x;
      if (f.input.left) shipX -= 360 * f.dt;
      if (f.input.right) shipX += 360 * f.dt;
      shipX = Math.max(HALF_W, Math.min(f.w - HALF_W, shipX));

      const speed = 140 + clock * 13;
      spawnAt -= f.dt;
      if (spawnAt <= 0) {
        const r = 10 + f.rng() * 9;
        rocks.push({
          x: r + 6 + f.rng() * Math.max(1, f.w - 2 * r - 12),
          y: -r,
          vy: speed + f.rng() * 70,
          r,
          spin: f.rng() * Math.PI
        });
        spawnAt = Math.max(0.24, 0.62 - clock * 0.007);
      }

      for (const rk of rocks) rk.y += rk.vy * f.dt;

      const keep: Rock[] = [];
      for (const rk of rocks) {
        if (rk.y - rk.r > f.h) {
          dodged += 1;
          score += 5;
          f.setScore(score);
          continue;
        }
        const dx = Math.abs(rk.x - shipX);
        const dy = Math.abs(rk.y - shipY);
        if (invuln <= 0 && dx < rk.r + HALF_W - 4 && dy < rk.r + 12) {
          lives -= 1;
          invuln = 1.1;
          flash = 0.3;
          if (lives <= 0) {
            f.setScore(score);
            f.over();
            return;
          }
          continue;
        }
        keep.push(rk);
      }
      rocks = keep;

      if (clock > 90) f.over();
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(120,180,255,0.07)');

      for (const rk of rocks) {
        ctx.save();
        ctx.translate(rk.x, rk.y);
        ctx.rotate(rk.spin + rk.y * 0.01);
        ctx.fillStyle = 'rgba(180,196,230,0.85)';
        roundRect(ctx, -rk.r, -rk.r, rk.r * 2, rk.r * 2, rk.r * 0.45);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      const blink = invuln > 0 && Math.floor(invuln * 12) % 2 === 0;
      if (!blink) {
        glow(ctx, flash > 0 ? '#f87171' : GOLD, 18, () => {
          ctx.fillStyle = flash > 0 ? '#f87171' : '#ffe6a8';
          ctx.beginPath();
          ctx.moveTo(shipX, shipY - 16);
          ctx.lineTo(shipX + HALF_W, shipY + 14);
          ctx.lineTo(shipX, shipY + 8);
          ctx.lineTo(shipX - HALF_W, shipY + 14);
          ctx.closePath();
          ctx.fill();
        });
      }

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `${dodged}`, w - 60, 20, 11, 'rgba(255,255,255,0.4)', 'right');
      for (let i = 0; i < lives; i++) {
        ctx.fillStyle = 'rgba(248,113,113,0.9)';
        ctx.beginPath();
        ctx.arc(18 + i * 18, 20, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      text(ctx, 'حرّك بإصبعك وخلّي الصخور تعدّي', w / 2, h - 16, 11, 'rgba(255,255,255,0.4)');
    }
  };
}
