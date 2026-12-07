import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

/**
 * GOLD PONG — the oldest duel in arcade history. First to five.
 * Move with the pointer or the up/down keys; the house paddle tracks the ball.
 */
export function createPong(): ArcadeGame {
  let ballX = 0;
  let ballY = 0;
  let vx = 0;
  let vy = 0;
  let padY = 0;
  let cpuY = 0;
  let padH = 60;
  let padW = 10;
  let mine = 0;
  let theirs = 0;
  let serveT = 0.6;
  let rally = 0;
  let prevFire = false;

  const TARGET = 5;

  function serve(f: Parameters<ArcadeGame['init']>[0], toPlayer: boolean) {
    ballX = f.w / 2;
    ballY = f.h / 2;
    const speed = 240 + rally * 6;
    vx = (toPlayer ? -1 : 1) * speed;
    vy = (f.rng() - 0.5) * speed * 0.8;
    serveT = 0.5;
  }

  return {
    init(f) {
      padH = Math.max(46, f.h * 0.22);
      padW = Math.max(8, f.w * 0.022);
      padY = f.h / 2 - padH / 2;
      cpuY = padY;
      mine = 0;
      theirs = 0;
      rally = 0;
      prevFire = false;
      serve(f, true);
      f.setScore(0);
    },

    update(f) {
      const i = f.input;
      if (i.pointer.down || i.pointer.y > 0) {
        padY = i.pointer.y - padH / 2;
      }
      if (i.up) padY -= 420 * f.dt;
      if (i.down) padY += 420 * f.dt;
      padY = Math.max(0, Math.min(f.h - padH, padY));

      if (serveT > 0) {
        serveT -= f.dt;
        ballX = f.w / 2;
        ballY = f.h / 2;
        prevFire = i.fire;
        return;
      }

      ballX += vx * f.dt;
      ballY += vy * f.dt;

      if (ballY < 6) {
        ballY = 6;
        vy = Math.abs(vy);
      }
      if (ballY > f.h - 6) {
        ballY = f.h - 6;
        vy = -Math.abs(vy);
      }

      const px = padW + 10;
      if (vx < 0 && ballX - 6 <= px + padW && ballX > px && ballY > padY && ballY < padY + padH) {
        ballX = px + padW + 6;
        vx = Math.abs(vx) * 1.05;
        vy += (ballY - (padY + padH / 2)) * 4;
        rally += 1;
        f.setScore(mine * 20 + rally);
      }

      const cx = f.w - padW - 10;
      const target = ballY - padH / 2;
      cpuY += Math.max(-1, Math.min(1, (target - cpuY) * 0.12 + (ballY - (cpuY + padH / 2)) * 0.02)) * 260 * f.dt;
      cpuY = Math.max(0, Math.min(f.h - padH, cpuY));
      if (vx > 0 && ballX + 6 >= cx && ballX < cx + padW && ballY > cpuY && ballY < cpuY + padH) {
        ballX = cx - 6;
        vx = -Math.abs(vx) * 1.05;
        vy += (ballY - (cpuY + padH / 2)) * 4;
        rally += 1;
      }

      if (ballX < -20) {
        theirs += 1;
        rally = 0;
        serve(f, true);
      } else if (ballX > f.w + 20) {
        mine += 1;
        rally = 0;
        f.setScore(mine * 20 + rally);
        serve(f, false);
      }

      if (mine >= TARGET || theirs >= TARGET) f.over();
      prevFire = i.fire;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(232,182,76,0.06)');

      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
      ctx.setLineDash([]);

      glow(ctx, GOLD, 14, () => {
        ctx.fillStyle = '#ffe6a8';
        roundRect(ctx, padW + 10, padY, padW, padH, 5);
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(127,209,224,0.9)';
      roundRect(ctx, w - padW - 10, cpuY, padW, padH, 5);
      ctx.fill();

      glow(ctx, '#ffffff', 16, () => {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ballX, ballY, 6, 0, Math.PI * 2);
        ctx.fill();
      });

      text(ctx, `${mine * 20 + rally}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `${mine} : ${theirs}`, w / 2, 20, 14, 'rgba(255,255,255,0.5)');
    }
  };
}
