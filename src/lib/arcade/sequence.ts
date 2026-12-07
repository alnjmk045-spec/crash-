import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Pad = { x: number; y: number; w: number; h: number };

/**
 * GOLD SEQUENCE — four pads light up in order, then you repeat it. Every level
 * adds one more step. One wrong tap ends the run.
 */
export function createSequence(): ArcadeGame {
  let pads: Pad[] = [];
  let order: number[] = [];
  let phase: 'show' | 'input' = 'show';
  let showAt = 0;
  let level = 0;
  let cursor = 0;
  let score = 0;
  let prevDown = false;
  let flash = { idx: -1, t: 0, good: true };

  const GAP = 0.42;
  const ON = 0.3;

  function lightAt(f: Parameters<ArcadeGame['init']>[0]) {
    const elapsed = f.t - showAt;
    const i = Math.floor(elapsed / GAP);
    if (i >= order.length) return -1;
    return elapsed - i * GAP < ON ? order[i]! : -1;
  }

  return {
    init(f) {
      const size = Math.min(f.w * 0.82, f.h * 0.6);
      const pad = size / 2 - 8;
      const x0 = (f.w - size) / 2;
      const y0 = f.h * 0.24;
      pads = [
        { x: x0, y: y0, w: pad, h: pad },
        { x: x0 + pad + 16, y: y0, w: pad, h: pad },
        { x: x0, y: y0 + pad + 16, w: pad, h: pad },
        { x: x0 + pad + 16, y: y0 + pad + 16, w: pad, h: pad }
      ];
      order = [];
      for (let i = 0; i < 3; i++) order.push(Math.floor(f.rng() * 4));
      phase = 'show';
      showAt = 0;
      level = 0;
      cursor = 0;
      score = 0;
      prevDown = false;
      flash = { idx: -1, t: 0, good: true };
      f.setScore(0);
    },

    update(f) {
      if (phase === 'show') {
        if (f.t - showAt >= order.length * GAP + 0.25) {
          phase = 'input';
          cursor = 0;
        }
        return;
      }

      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const px = f.input.pointer.x;
        const py = f.input.pointer.y;
        pads.forEach((p, i) => {
          if (px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.h) {
            if (i === order[cursor]) {
              cursor += 1;
              score += 6 + level * 2;
              f.setScore(score);
              flash = { idx: i, t: 0.18, good: true };
              if (cursor >= order.length) {
                level += 1;
                order.push(Math.floor(f.rng() * 4));
                phase = 'show';
                showAt = f.t;
              }
            } else {
              flash = { idx: i, t: 0.25, good: false };
              f.setScore(score);
              f.over();
            }
          }
        });
      }
      prevDown = down;
      if (flash.t > 0) flash.t -= f.dt;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(167,139,250,0.08)');
      const lit = phase === 'show' ? lightAt(f) : -1;
      const INKS = ['#e8b64c', '#7fd1e0', '#a78bfa', '#4ade80'];

      pads.forEach((p, i) => {
        const showing = lit === i;
        const tapped = flash.idx === i && flash.t > 0;
        const bright = showing || (tapped && flash.good);
        ctx.fillStyle = bright
          ? INKS[i]!
          : tapped && !flash.good
            ? 'rgba(248,113,113,0.5)'
            : 'rgba(255,255,255,0.05)';
        if (bright) {
          glow(ctx, INKS[i]!, 22, () => {
            roundRect(ctx, p.x, p.y, p.w, p.h, 16);
            ctx.fill();
          });
        } else {
          roundRect(ctx, p.x, p.y, p.w, p.h, 16);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(232,182,76,0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      text(
        ctx,
        phase === 'show' ? 'بص على الترتيب' : 'كرر الترتيب بنفس الشكل',
        w / 2,
        h * 0.15,
        Math.min(13, w * 0.038),
        'rgba(255,255,255,0.55)'
      );
      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `مستوى ${level + 1} · ${order.length} خطوة`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
