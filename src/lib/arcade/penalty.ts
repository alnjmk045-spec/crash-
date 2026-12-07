import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

/**
 * GOLD PENALTY — five kicks, one keeper. Aim inside the goal and strike.
 * A goal is 100; the keeper guesses a corner each time.
 */
export function createPenalty(): ArcadeGame {
  let goal = { x: 0, y: 0, w: 0, h: 0 };
  let aim = { x: 0, y: 0 };
  let keeper = { x: 0, y: 0, targetX: 0, diving: false, t: 0 };
  let ball = { x: 0, y: 0 };
  let shots = 0;
  let goals = 0;
  let phase: 'aim' | 'fly' | 'rest' = 'aim';
  let flightT = 0;
  let result: 'goal' | 'save' | 'miss' | null = null;
  let restT = 0;
  let prevDown = false;
  let crosshair = 0;

  const SHOTS = 5;

  function startShot(f: Parameters<ArcadeGame['init']>[0]) {
    const side = f.rng();
    keeper.targetX = goal.x + goal.w * (side < 0.34 ? 0.2 : side < 0.68 ? 0.5 : 0.8);
    keeper.diving = false;
    keeper.t = 0;
    result = null;
  }

  return {
    init(f) {
      const gw = Math.min(f.w * 0.82, f.h * 1.2);
      const gh = gw * 0.46;
      goal = { x: (f.w - gw) / 2, y: f.h * 0.16, w: gw, h: gh };
      aim = { x: f.w / 2, y: goal.y + goal.h / 2 };
      keeper = { x: f.w / 2, y: goal.y + goal.h * 0.6, targetX: f.w / 2, diving: false, t: 0 };
      ball = { x: f.w / 2, y: f.h - 30 };
      shots = 0;
      goals = 0;
      phase = 'aim';
      flightT = 0;
      result = null;
      restT = 0;
      prevDown = false;
      crosshair = 0;
      startShot(f);
      f.setScore(0);
    },

    update(f) {
      const down = f.input.pointer.down || f.input.fire;
      const tapped = down && !prevDown;
      prevDown = down;
      crosshair += f.dt;

      if (phase === 'aim') {
        if (tapped) {
          const px = f.input.pointer.x || f.w / 2;
          const py = f.input.pointer.y || goal.y + goal.h / 2;
          aim = {
            x: Math.max(goal.x + 8, Math.min(goal.x + goal.w - 8, px)),
            y: Math.max(goal.y + 8, Math.min(goal.y + goal.h - 8, py))
          };
          phase = 'fly';
          flightT = 0;
          keeper.diving = true;
          keeper.t = 0;
          shots += 1;
        }
      } else if (phase === 'fly') {
        flightT += f.dt;
        const k = Math.min(1, flightT / 0.55);
        ball.x = ball.x + (aim.x - f.w / 2) * f.dt * 2.2;
        ball.y = f.h - 30 + (aim.y - (f.h - 30)) * k;
        keeper.x += (keeper.targetX - keeper.x) * Math.min(1, f.dt * 7);
        if (k >= 1) {
          const inside = aim.x > goal.x && aim.x < goal.x + goal.w && aim.y > goal.y && aim.y < goal.y + goal.h;
          const reach = goal.w * 0.14;
          const saved = Math.abs(aim.x - keeper.x) < reach && aim.y > goal.y + goal.h * 0.3;
          if (!inside) result = 'miss';
          else if (saved) result = 'save';
          else result = 'goal';
          if (result === 'goal') {
            goals += 1;
            f.setScore(goals * 100);
          }
          phase = 'rest';
          restT = 0.9;
        }
      } else {
        restT -= f.dt;
        if (restT <= 0) {
          if (shots >= SHOTS) {
            f.over();
            return;
          }
          ball = { x: f.w / 2, y: f.h - 30 };
          phase = 'aim';
          startShot(f);
        }
      }
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(74,222,128,0.07)');

      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 4;
      ctx.strokeRect(goal.x, goal.y, goal.w, goal.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(goal.x + (goal.w / 8) * i, goal.y);
        ctx.lineTo(goal.x + (goal.w / 8) * i, goal.y + goal.h);
        ctx.stroke();
      }
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(goal.x, goal.y + (goal.h / 4) * i);
        ctx.lineTo(goal.x + goal.w, goal.y + (goal.h / 4) * i);
        ctx.stroke();
      }

      glow(ctx, '#7fd1e0', 12, () => {
        ctx.fillStyle = '#7fd1e0';
        roundRect(ctx, keeper.x - 12, goal.y + goal.h * 0.32, 24, goal.h * 0.62, 8);
        ctx.fill();
      });

      if (phase === 'aim') {
        const x = goal.x + goal.w / 2 + Math.sin(crosshair * 2.2) * goal.w * 0.3;
        const y = goal.y + goal.h / 2 + Math.cos(crosshair * 1.6) * goal.h * 0.22;
        ctx.strokeStyle = 'rgba(232,182,76,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.moveTo(x - 16, y);
        ctx.lineTo(x - 6, y);
        ctx.moveTo(x + 6, y);
        ctx.lineTo(x + 16, y);
        ctx.stroke();
        text(ctx, 'اضغط داخل المرمى للتسديد', w / 2, goal.y - 14, 12, 'rgba(255,255,255,0.55)');
      }

      glow(ctx, '#ffffff', 12, () => {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
        ctx.fill();
      });

      if (result) {
        const label = result === 'goal' ? 'هدف! +100' : result === 'save' ? 'تصدّى الحارس' : 'خارج المرمى';
        text(ctx, label, w / 2, goal.y + goal.h + 26, 15, result === 'goal' ? GOLD : '#fca5a5');
      }

      text(ctx, `${goals * 100}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `تسديدات ${shots}/${SHOTS}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
