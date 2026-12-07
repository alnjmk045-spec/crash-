import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

const ATTEMPTS = 8;
const PERIOD = 1.5;
const HALF = 0.11;

/**
 * GOLD TIMING — a marker sweeps back and forth. Stop it inside the gold zone.
 * Eight tries, and the closer to the middle the more it pays.
 */
export function createTiming(): ArcadeGame {
  let zones: number[] = [];
  let attempt = 0;
  let score = 0;
  let prevDown = false;
  let hitAt = -1;
  let hitGood = false;
  let lastGap = 1;

  function position(f: Parameters<ArcadeGame['init']>[0]) {
    const p = (f.t % PERIOD) / PERIOD;
    return p < 0.5 ? p * 2 : 2 - p * 2;
  }

  return {
    init(f) {
      zones = [];
      for (let i = 0; i < ATTEMPTS; i++) zones.push(0.2 + f.rng() * 0.6);
      attempt = 0;
      score = 0;
      prevDown = false;
      hitAt = -1;
      hitGood = false;
      lastGap = 1;
      f.setScore(0);
    },

    update(f) {
      if (attempt >= ATTEMPTS) {
        f.setScore(score);
        f.over();
        return;
      }
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const pos = position(f);
        const zone = zones[attempt]!;
        const gap = Math.abs(pos - zone);
        lastGap = gap;
        hitGood = gap <= HALF;
        hitAt = attempt;
        if (hitGood) {
          score += 15 + Math.round(((HALF - gap) / HALF) * 30);
          f.setScore(score);
        }
        attempt += 1;
        if (attempt >= ATTEMPTS) {
          f.setScore(score);
          f.over();
          return;
        }
      }
      prevDown = down;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(255,214,120,0.06)');

      const barX = w * 0.08;
      const barW = w * 0.84;
      const barY = h * 0.42;
      const barH = Math.max(26, h * 0.07);
      const zone = zones[Math.min(attempt, ATTEMPTS - 1)]!;

      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      roundRect(ctx, barX, barY, barW, barH, barH / 2);
      ctx.fill();
      glow(ctx, GOLD, 16, () => {
        ctx.fillStyle = 'rgba(232,182,76,0.85)';
        roundRect(ctx, barX + barW * (zone - HALF), barY, barW * HALF * 2, barH, barH / 2);
        ctx.fill();
      });

      const pos = position(f);
      const markerX = barX + barW * pos;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(markerX - 2, barY - 14, 4, barH + 28);

      if (hitAt >= 0 && hitAt === attempt - 1) {
        text(
          ctx,
          hitGood ? 'جوه المنطقة' : 'برّه المنطقة',
          w / 2,
          barY + barH + 42,
          Math.min(20, w * 0.06),
          hitGood ? '#4ade80' : '#f87171'
        );
      }

      text(ctx, 'دوس والعلامة جوه المنطقة الذهبية', w / 2, h * 0.2, Math.min(13, w * 0.038), 'rgba(255,255,255,0.55)');
      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `محاولة ${Math.min(attempt + 1, ATTEMPTS)}/${ATTEMPTS}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
      text(ctx, `آخر دقة ${Math.round((1 - Math.min(1, lastGap)) * 100)}%`, w / 2, h - 16, 11, 'rgba(255,255,255,0.35)');
    }
  };
}
