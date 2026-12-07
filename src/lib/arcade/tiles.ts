import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Tile = { lane: number; y: number; hit: boolean };

/**
 * GOLD TILES — tap the lane the moment the tile crosses the strike bar.
 * Four lanes, rising speed, three misses end the run.
 */
export function createTiles(): ArcadeGame {
  const LANES = 4;
  let laneW = 60;
  let ox = 0;
  let tileH = 60;
  let tiles: Tile[] = [];
  let spawnAt = 0.6;
  let speed = 240;
  let hits = 0;
  let misses = 0;
  let combo = 0;
  let spawned = 0;
  let prevDown = false;
  let flash = 0;
  let flashLane = -1;

  const TOTAL = 40;

  function strikeTop(h: number) {
    return h - Math.max(56, h * 0.18);
  }

  return {
    init(f) {
      laneW = f.w / LANES;
      ox = 0;
      tileH = Math.max(46, Math.min(f.w / LANES, f.h * 0.16));
      tiles = [];
      spawnAt = 0.6;
      speed = Math.max(180, f.h * 0.5);
      hits = 0;
      misses = 0;
      combo = 0;
      spawned = 0;
      prevDown = false;
      flash = 0;
      flashLane = -1;
      f.setScore(0);
    },

    update(f) {
      const down = f.input.pointer.down || f.input.fire;
      const tapX = f.input.pointer.x;
      const tapLane = Math.max(0, Math.min(LANES - 1, Math.floor(tapX / laneW)));

      if (down && !prevDown) {
        const zoneTop = strikeTop(f.h) - tileH * 0.6;
        const zoneBottom = f.h + 8;
        let best: Tile | null = null;
        for (const t of tiles) {
          if (t.lane !== tapLane || t.hit) continue;
          const centre = t.y + tileH / 2;
          if (centre >= zoneTop && centre <= zoneBottom) {
            if (!best || t.y > best.y) best = t;
          }
        }
        if (best) {
          best.hit = true;
          hits += 1;
          combo += 1;
          f.setScore(hits * 10 + combo * 2);
          flash = 0.12;
          flashLane = tapLane;
        } else {
          misses += 1;
          combo = 0;
        }
      }
      prevDown = down;
      if (flash > 0) flash -= f.dt;

      speed = Math.max(200, f.h * 0.5 + hits * 12);
      for (const t of tiles) t.y += speed * f.dt;

      spawnAt -= f.dt;
      if (spawnAt <= 0 && spawned < TOTAL) {
        const lane = Math.floor(f.rng() * LANES);
        tiles.push({ lane, y: -tileH, hit: false });
        spawned += 1;
        spawnAt = Math.max(0.32, 0.72 - hits * 0.012);
      }

      const barTop = strikeTop(f.h);
      for (const t of tiles) {
        if (t.hit || t.y > f.h) continue;
        if (t.y > barTop + tileH * 0.55) {
          t.hit = true;
          misses += 1;
          combo = 0;
        }
      }
      tiles = tiles.filter((t) => t.y < f.h + tileH);

      if (misses >= 3) f.over();
      if (spawned >= TOTAL && tiles.length === 0) f.over();
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(167,139,250,0.08)');

      for (let l = 0; l < LANES; l++) {
        ctx.fillStyle = l % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(ox + l * laneW, 0, laneW, h);
        if (flash > 0 && flashLane === l) {
          ctx.fillStyle = 'rgba(232,182,76,0.18)';
          ctx.fillRect(ox + l * laneW, 0, laneW, h);
        }
      }

      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let l = 1; l < LANES; l++) {
        ctx.beginPath();
        ctx.moveTo(ox + l * laneW, 0);
        ctx.lineTo(ox + l * laneW, h);
        ctx.stroke();
      }

      const barTop = strikeTop(h);
      ctx.fillStyle = 'rgba(232,182,76,0.16)';
      ctx.fillRect(ox, barTop, laneW * LANES, h - barTop);
      ctx.strokeStyle = 'rgba(232,182,76,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox, barTop);
      ctx.lineTo(ox + laneW * LANES, barTop);
      ctx.stroke();

      for (const t of tiles) {
        if (t.hit) continue;
        const x = ox + t.lane * laneW + 3;
        glow(ctx, GOLD, 12, () => {
          ctx.fillStyle = 'rgba(232,182,76,0.9)';
          roundRect(ctx, x, t.y, laneW - 6, tileH - 6, 8);
          ctx.fill();
        });
      }

      text(ctx, `${hits * 10 + combo * 2}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `أخطاء ${misses}/3`, 14, 20, 11, misses ? '#fca5a5' : 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
