import { type ArcadeGame, glow, paintBackdrop, text, GOLD } from './types';

type Target = { x: number; y: number; r: number; born: number; life: number };

/**
 * GOLD AIM — targets pop up for a heartbeat. Tap them before they fade.
 * Precision and speed both pay; twenty-five targets end the round.
 */
export function createAim(): ArcadeGame {
  let targets: Target[] = [];
  let hits = 0;
  let shots = 0;
  let spawned = 0;
  let spawnAt = 0.3;
  let prevDown = false;
  let clock = 0;
  let streak = 0;
  let bestStreak = 0;
  let lastHit = { x: 0, y: 0, t: 0 };

  const TOTAL = 25;

  return {
    init(f) {
      targets = [];
      hits = 0;
      shots = 0;
      spawned = 0;
      spawnAt = 0.3;
      prevDown = false;
      clock = 0;
      streak = 0;
      bestStreak = 0;
      lastHit = { x: 0, y: 0, t: 0 };
      f.setScore(0);
    },

    update(f) {
      clock += f.dt;
      const down = f.input.pointer.down || f.input.fire;

      if (down && !prevDown) {
        shots += 1;
        const x = f.input.pointer.x;
        const y = f.input.pointer.y;
        let bestIdx = -1;
        let bestD = Infinity;
        targets.forEach((t, i) => {
          const d = Math.hypot(t.x - x, t.y - y);
          if (d <= t.r + 8 && d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        });
        if (bestIdx >= 0) {
          const t = targets[bestIdx];
          targets.splice(bestIdx, 1);
          hits += 1;
          streak += 1;
          bestStreak = Math.max(bestStreak, streak);
          const quick = Math.max(0, 1 - (clock - t.born) / t.life);
          f.setScore(Math.round(hits * 20 + bestStreak * 6 + quick * 40));
          lastHit = { x: t.x, y: t.y, t: 0.25 };
        } else {
          streak = 0;
        }
      }
      prevDown = down;
      if (lastHit.t > 0) lastHit.t -= f.dt;

      targets = targets.filter((t) => clock - t.born < t.life);
      if (targets.length === 0 && spawned < TOTAL) {
        spawnAt -= f.dt;
        if (spawnAt <= 0) {
          const r = Math.max(16, Math.min(30, f.w * 0.055));
          targets.push({
            x: r + 10 + f.rng() * (f.w - r * 2 - 20),
            y: r + 46 + f.rng() * (f.h - r * 2 - 70),
            r,
            born: clock,
            life: Math.max(0.85, 1.7 - spawned * 0.03)
          });
          spawned += 1;
          spawnAt = 0.25;
        }
      }

      if (spawned >= TOTAL && targets.length === 0) f.over();
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(127,209,224,0.07)');

      targets.forEach((t) => {
        const age = (clock - t.born) / t.life;
        const alpha = Math.max(0.25, 1 - age);
        glow(ctx, '#7fd1e0', 16, () => {
          ctx.strokeStyle = `rgba(232,182,76,${alpha})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = `rgba(232,182,76,${0.12 * alpha})`;
          ctx.fill();
          ctx.fillStyle = `rgba(255,255,255,${alpha})`;
          ctx.beginPath();
          ctx.arc(t.x, t.y, Math.max(2.5, t.r * 0.18), 0, Math.PI * 2);
          ctx.fill();
        });
      });

      if (lastHit.t > 0) {
        ctx.strokeStyle = `rgba(232,182,76,${lastHit.t * 3})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(lastHit.x, lastHit.y, 26 * (1.25 - lastHit.t), 0, Math.PI * 2);
        ctx.stroke();
      }

      const acc = shots ? Math.round((hits / shots) * 100) : 100;
      text(ctx, `${Math.round(hits * 20 + bestStreak * 6)}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `دقة ${acc}%`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
