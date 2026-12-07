import { type ArcadeGame, glow, paintBackdrop, text, GOLD } from './types';

/**
 * GOLD HOOPS — eight shots, one hoop that keeps moving. Tap where you want the
 * ball to land: dead centre is a three, clipping the rim is a two.
 */
export function createHoops(): ArcadeGame {
  let ballX = 0;
  let ballY = 0;
  let fromX = 0;
  let fromY = 0;
  let toX = 0;
  let toY = 0;
  let hoopX = 0;
  let hoopY = 0;
  let rim = 34;
  let phase: 'aim' | 'fly' | 'rest' = 'aim';
  let flightT = 0;
  let shots = 0;
  let score = 0;
  let prevDown = false;
  let restT = 0;
  let message = '';
  let hoopDrift = 0;

  const SHOTS = 8;
  const FLIGHT = 0.55;

  function newHoop(f: Parameters<ArcadeGame['init']>[0]) {
    hoopX = f.w * (0.3 + f.rng() * 0.4);
    hoopY = f.h * (0.24 + f.rng() * 0.12);
    hoopDrift = (f.rng() - 0.5) * 0.9;
  }

  function resetBall(f: Parameters<ArcadeGame['init']>[0]) {
    ballX = f.w * 0.5;
    ballY = f.h - 26;
    fromX = ballX;
    fromY = ballY;
    toX = ballX;
    toY = ballY;
    phase = 'aim';
    message = '';
  }

  return {
    init(f) {
      rim = Math.max(28, Math.min(44, f.w * 0.1));
      shots = 0;
      score = 0;
      prevDown = false;
      restT = 0;
      newHoop(f);
      resetBall(f);
      f.setScore(0);
    },

    update(f) {
      const down = f.input.pointer.down || f.input.fire;
      const tapped = down && !prevDown;
      prevDown = down;

      if (phase === 'aim' || phase === 'rest') {
        hoopX += hoopDrift * 26 * f.dt;
        if (hoopX < f.w * 0.16 || hoopX > f.w * 0.84) hoopDrift = -hoopDrift;
      }

      if (phase === 'aim' && tapped) {
        fromX = ballX;
        fromY = ballY;
        toX = f.input.pointer.x;
        toY = f.input.pointer.y;
        phase = 'fly';
        flightT = 0;
        shots += 1;
      }

      if (phase === 'fly') {
        flightT += f.dt;
        const k = Math.min(1, flightT / FLIGHT);
        ballX = fromX + (toX - fromX) * k;
        ballY = fromY + (toY - fromY) * k - Math.sin(k * Math.PI) * f.h * 0.22;
        if (k >= 1) {
          const dx = Math.abs(toX - hoopX);
          const dy = Math.abs(toY - hoopY);
          if (dx < rim * 0.42 && dy < 26) {
            score += 3;
            message = 'رمية نظيفة +3';
          } else if (dx < rim && dy < 42) {
            score += 2;
            message = 'على الحلقة +2';
          } else {
            message = 'بعيد';
          }
          f.setScore(score);
          phase = 'rest';
          restT = 0.7;
        }
      }

      if (phase === 'rest') {
        restT -= f.dt;
        if (restT <= 0) {
          if (shots >= SHOTS) {
            f.over();
            return;
          }
          newHoop(f);
          resetBall(f);
        }
      }
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(255,170,90,0.07)');

      ctx.strokeStyle = 'rgba(232,182,76,0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(hoopX - rim, hoopY);
      ctx.lineTo(hoopX + rim, hoopY);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(hoopX + (rim / 3) * i, hoopY);
        ctx.lineTo(hoopX + (rim / 3.6) * i, hoopY + 22);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(hoopX - rim, hoopY + 22);
      ctx.lineTo(hoopX + rim, hoopY + 22);
      ctx.stroke();

      glow(ctx, '#ffb066', 18, () => {
        ctx.fillStyle = '#ffcf8a';
        ctx.beginPath();
        ctx.arc(ballX, ballY, 11, 0, Math.PI * 2);
        ctx.fill();
      });

      if (phase === 'aim') {
        text(ctx, 'دوس فين ما عايز الكرة تنزل', w / 2, h - 58, 12, 'rgba(255,255,255,0.55)');
      }
      if (message) text(ctx, message, w / 2, h - 78, 12, '#ffe6a8');

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `رميات ${shots}/${SHOTS}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
