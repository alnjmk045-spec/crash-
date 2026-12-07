import { type ArcadeGame, glow, paintBackdrop, text, GOLD } from './types';

type Dart = { x: number; y: number; points: number };

/**
 * GOLD DARTS — the crosshair drifts across the board. Tap to throw three darts.
 * Bull is 60, the inner ring 30, the body 15, the edge 5.
 */
export function createDarts(): ArcadeGame {
  let cx = 0;
  let cy = 0;
  let radius = 100;
  let clock = 0;
  let darts: Dart[] = [];
  let score = 0;
  let prevDown = false;
  let showAt = 0;

  const DARTS = 3;

  function ringPoints(d: number): number {
    if (d <= radius * 0.12) return 60;
    if (d <= radius * 0.32) return 30;
    if (d <= radius * 0.62) return 15;
    if (d <= radius) return 5;
    return 0;
  }

  return {
    init(f) {
      radius = Math.min(f.w, f.h) * 0.36;
      cx = f.w / 2;
      cy = f.h / 2 + 4;
      clock = 0;
      darts = [];
      score = 0;
      prevDown = false;
      showAt = 0;
      f.setScore(0);
    },

    update(f) {
      clock += f.dt;
      showAt += f.dt;
      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown && darts.length < DARTS) {
        const x = cx + Math.sin(clock * 1.9) * radius * 0.95;
        const y = cy + Math.cos(clock * 1.35) * radius * 0.95;
        const pts = ringPoints(Math.hypot(x - cx, y - cy));
        darts.push({ x, y, points: pts });
        score += pts;
        f.setScore(score);
      }
      prevDown = down;
      if (darts.length >= DARTS && showAt > 0.9) f.over();
      if (darts.length >= DARTS) showAt += f.dt;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(232,182,76,0.07)');

      const rings: { r: number; color: string }[] = [
        { r: radius, color: 'rgba(255,255,255,0.05)' },
        { r: radius * 0.62, color: 'rgba(232,182,76,0.18)' },
        { r: radius * 0.32, color: 'rgba(232,182,76,0.35)' },
        { r: radius * 0.12, color: 'rgba(232,182,76,0.85)' }
      ];
      for (const ring of rings) {
        ctx.fillStyle = ring.color;
        ctx.beginPath();
        ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(232,182,76,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      for (const d of darts) {
        ctx.fillStyle = d.points > 0 ? '#fff' : '#94a3b8';
        ctx.beginPath();
        ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, String(d.points), d.x, d.y - 12, 11, '#ffe6a8');
      }

      if (darts.length < DARTS) {
        const x = cx + Math.sin(clock * 1.9) * radius * 0.95;
        const y = cy + Math.cos(clock * 1.35) * radius * 0.95;
        glow(ctx, GOLD, 14, () => {
          ctx.strokeStyle = '#ffe6a8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x - 14, y);
          ctx.lineTo(x - 5, y);
          ctx.moveTo(x + 5, y);
          ctx.lineTo(x + 14, y);
          ctx.moveTo(x, y - 14);
          ctx.lineTo(x, y - 5);
          ctx.moveTo(x, y + 5);
          ctx.lineTo(x, y + 14);
          ctx.stroke();
        });
      }

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `سهام ${darts.length}/${DARTS}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
