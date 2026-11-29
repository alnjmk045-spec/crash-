import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Block = { x: number; w: number; y: number; hue: number };

/**
 * SKY STACK — precision tower builder.
 * A block slides back and forth; tap to drop it. The overlapping part stays,
 * the rest is sliced off. Miss completely and the tower falls.
 */
export function createStack(): ArcadeGame {
  let blocks: Block[] = [];
  let moving = { x: 0, w: 0, dir: 1, speed: 260 };
  let camY = 0;
  let baseY = 0;
  let blockH = 26;
  let perfects = 0;

  function drop(f: Parameters<ArcadeGame['update']>[0]) {
    const prev = blocks[blocks.length - 1];
    const left = Math.max(moving.x, prev.x);
    const right = Math.min(moving.x + moving.w, prev.x + prev.w);
    const overlap = right - left;
    if (overlap <= 2) {
      f.over();
      return;
    }
    const diff = Math.abs(moving.x - prev.x);
    if (diff < 5) perfects += 1;
    const w = Math.max(10, overlap);
    blocks.push({ x: left, w, y: prev.y - blockH, hue: (blocks.length * 24) % 360 });
    f.setScore(Math.max(0, blocks.length - 1) * 10 + perfects * 5);

    camY = Math.max(0, blocks.length * blockH - (f.h - 180));
    const speed = Math.min(260 + blocks.length * 12, 720);
    moving = {
      x: f.rng() < 0.5 ? 0 : f.w - w,
      w,
      dir: 1,
      speed
    };
    if (blocks.length > 40) f.over();
  }

  return {
    init(f) {
      baseY = f.h - 60;
      blockH = 26;
      blocks = [{ x: f.w / 2 - 70, w: 140, y: baseY, hue: 40 }];
      moving = { x: 0, w: 140, dir: 1, speed: 260 };
      camY = 0;
      perfects = 0;
      f.setScore(0);
    },

    update(f) {
      const dt = f.dt;
      moving.x += moving.dir * moving.speed * dt;
      if (moving.x <= 0) {
        moving.x = 0;
        moving.dir = 1;
      }
      if (moving.x + moving.w >= f.w) {
        moving.x = f.w - moving.w;
        moving.dir = -1;
      }
      const tapped = f.input.fire || f.input.up || f.input.pointer.down;
      if (tapped) drop(f);
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(167,139,250,0.10)');

      ctx.save();
      ctx.translate(0, camY);

      for (const b of blocks) {
        const y = b.y;
        if (y + camY > h + 60 || y + camY < -60) continue;
        glow(ctx, `hsl(${b.hue}, 80%, 60%)`, 14, () => {
          const g = ctx.createLinearGradient(b.x, y, b.x, y + blockH);
          g.addColorStop(0, `hsl(${b.hue}, 85%, 62%)`);
          g.addColorStop(1, `hsl(${b.hue}, 70%, 40%)`);
          ctx.fillStyle = g;
          roundRect(ctx, b.x, y, b.w, blockH, 4);
          ctx.fill();
        });
      }

      const my = blocks[blocks.length - 1].y - blockH;
      glow(ctx, GOLD, 20, () => {
        ctx.fillStyle = '#ffe6a8';
        roundRect(ctx, moving.x, my, moving.w, blockH, 4);
        ctx.fill();
      });

      ctx.restore();

      text(ctx, `${Math.max(0, blocks.length - 1) * 10 + perfects * 5}`, w - 22, 32, 28, GOLD, 'right');
      text(ctx, `الطابق ${blocks.length}`, 22, 32, 14, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
