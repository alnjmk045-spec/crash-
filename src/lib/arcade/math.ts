import { type ArcadeGame, glow, paintBackdrop, roundRect, text, GOLD } from './types';

type Question = { prompt: string; answer: number; options: number[] };

/**
 * MATH SPRINT — twelve sums, four answers each, a clock on every one.
 * A right answer pays 10 plus whatever is left of the timer.
 */
export function createMath(): ArcadeGame {
  let questions: Question[] = [];
  let index = 0;
  let score = 0;
  let correct = 0;
  let questionAt = 0;
  let prevDown = false;
  let flash = { idx: -1, good: false, t: 0 };
  let buttons: { x: number; y: number; w: number; h: number }[] = [];

  const ROUNDS = 12;
  const LIMIT = 6;

  function makeQuestion(f: Parameters<ArcadeGame['init']>[0]): Question {
    const kind = Math.floor(f.rng() * 3);
    let a = 2 + Math.floor(f.rng() * 18);
    let b = 2 + Math.floor(f.rng() * 12);
    if (kind === 1 && b > a) [a, b] = [b, a];
    const answer = kind === 0 ? a + b : kind === 1 ? a - b : a * b;
    const prompt = kind === 0 ? `${a} + ${b}` : kind === 1 ? `${a} − ${b}` : `${a} × ${b}`;
    const options = [answer];
    let guard = 0;
    while (options.length < 4 && guard < 60) {
      guard += 1;
      const delta = (Math.floor(f.rng() * 9) - 4) * (kind === 2 ? 3 : 1);
      const candidate = answer + (delta === 0 ? 7 : delta);
      if (candidate >= 0 && !options.includes(candidate)) options.push(candidate);
    }
    while (options.length < 4) options.push(answer + options.length * 5);
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(f.rng() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    return { prompt, answer, options };
  }

  function next(f: Parameters<ArcadeGame['init']>[0]) {
    index += 1;
    questionAt = f.t;
    if (index >= ROUNDS) {
      f.over();
      return;
    }
    if (!questions[index]) questions[index] = makeQuestion(f);
  }

  return {
    init(f) {
      questions = [makeQuestion(f)];
      index = 0;
      score = 0;
      correct = 0;
      questionAt = 0;
      prevDown = false;
      flash = { idx: -1, good: false, t: 0 };
      const bw = f.w * 0.42;
      const bh = Math.max(38, f.h * 0.11);
      const gap = 12;
      const left = (f.w - bw * 2 - gap) / 2;
      const top = f.h * 0.46;
      buttons = [
        { x: left, y: top, w: bw, h: bh },
        { x: left + bw + gap, y: top, w: bw, h: bh },
        { x: left, y: top + bh + gap, w: bw, h: bh },
        { x: left + bw + gap, y: top + bh + gap, w: bw, h: bh }
      ];
      f.setScore(0);
    },

    update(f) {
      const q = questions[index];
      if (!q) {
        f.over();
        return;
      }
      const left = LIMIT - (f.t - questionAt);
      if (left <= 0) {
        next(f);
        return;
      }

      const down = f.input.pointer.down || f.input.fire;
      if (down && !prevDown) {
        const px = f.input.pointer.x;
        const py = f.input.pointer.y;
        buttons.forEach((b, i) => {
          if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
            const value = q.options[i];
            if (value === q.answer) {
              correct += 1;
              score += 10 + Math.round(left);
              f.setScore(score);
              flash = { idx: i, good: true, t: 0.2 };
            } else {
              flash = { idx: i, good: false, t: 0.2 };
            }
            next(f);
          }
        });
      }
      prevDown = down;
      if (flash.t > 0) flash.t -= f.dt;
    },

    draw(f) {
      const { ctx, w, h } = f;
      paintBackdrop(ctx, w, h, 'rgba(127,209,224,0.07)');
      const q = questions[index];
      if (!q) return;

      const left = Math.max(0, LIMIT - (f.t - questionAt));
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, w * 0.2, 44, w * 0.6, 8, 4);
      ctx.fill();
      ctx.fillStyle = left > 2 ? 'rgba(232,182,76,0.9)' : 'rgba(248,113,113,0.9)';
      roundRect(ctx, w * 0.2, 44, (w * 0.6 * left) / LIMIT, 8, 4);
      ctx.fill();

      glow(ctx, GOLD, 18, () => text(ctx, q.prompt, w / 2, h * 0.26, Math.min(46, w * 0.16), '#ffe6a8'));

      buttons.forEach((b, i) => {
        const active = flash.idx === i && flash.t > 0;
        ctx.fillStyle = active ? (flash.good ? 'rgba(74,222,128,0.35)' : 'rgba(248,113,113,0.3)') : 'rgba(255,255,255,0.06)';
        roundRect(ctx, b.x, b.y, b.w, b.h, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(232,182,76,0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
        text(ctx, String(q.options[i]), b.x + b.w / 2, b.y + b.h / 2, Math.min(24, b.h * 0.5), '#ffffff');
      });

      text(ctx, `${score}`, w - 14, 20, 18, GOLD, 'right');
      text(ctx, `سؤال ${index + 1}/${ROUNDS}`, 14, 20, 11, 'rgba(255,255,255,0.45)', 'left');
    }
  };
}
