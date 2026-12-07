import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Item = { x: number; y: number; vy: number; bomb: boolean; r: number };

/**
 * GOLD CATCH — a basket at the bottom, coins and bombs falling.
 * Move with the pointer or the arrow keys. Three bombs and the round ends.
 */
export function createCatch(): ArcadeGame {
  let basketX = 0;
  let basketW = 70;
  let items: Item[] = [];
  let caught = 0;
  let lives = 3;
  let dropped = 0;
  let spawnAt = 0.5;
  let clock = 0;

  const TOTAL = 26;

  return {
    init(f) {
      basketW = Math.max(56, Math.min(96, f.w * 0.22));
      basketX = f.w / 2 - basketW / 2;
      items = [];
      caught = 0;
      lives = 3;
      dropped = 0;
      spawnAt = 0.5;
      clock = 0;
      f.setScore(0);
    },

    update(f) {
      clock += f.dt;
      const speed = 150 + dropped * 6;
      if (f.input.pointer.x > 0) basketX = f.input.pointer.x - basketW / 2;
      if (f.input.left) basketX -= 420 * f.dt;
      if (f.input.right) basketX += 420 * f.dt;
      basketX = Math.max(0, Math.min(f.w - basketW, basketX));

      spawnAt -= f.dt;
      if (spawnAt <= 0 && dropped < TOTAL) {
        items.push({
          x: 16 + f.rng() * (f.w - 32),
          y: -16,
          vy: speed + f.rng() * 60,
          bomb: f.rng() < 0.24,
          r: 11
        });
        dropped += 1;
        spawnAt = Math.max(0.32, 0.75 - dropped * 0.012);
      }

      const basketY = f.h - 34;
      for (const it of items) it.y += it.vy * f.dt;

      items = items.filter((it) => {
        if (it.y + it.r >= basketY && it.y < basketY + 22) {
          const centre = basketX + basketW / 2;
          if (Math.abs(it.x - centre) < basketW / 2 + it.r) {
            if (it.bomb) lives -= 1;
            else {
              caught += 1;
              f.setScore(caught * 10);
            }
            return false;
          }
        }
        if (it.y - it.r > f.h) {
          if (!it.bomb) lives -= 0;
          return false;
        }
        return true;
      });

      if (lives <= 0 || (dropped >= TOTAL && items.length === 0)) f.over();
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(232,182,76,0.07)');

      for (const it of items) {
        const color = it.bomb ? '#ef4444' : GOLD;
        glow(ctx, color, 14, () => {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
          ctx.fill();
        });
        if (it.bomb) text(ctx, '✸', it.x, it.y, it.r, '#1a0505');
      }

      glow(ctx, '#ffe6a8', 16, () => {
        ctx.fillStyle = '#ffe6a8';
        roundRect(ctx, basketX, h - 34, basketW, 20, 8);
        ctx.fill();
      });

      text(ctx, `${caught * 10}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `قلوب ${Math.max(0, lives)}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
