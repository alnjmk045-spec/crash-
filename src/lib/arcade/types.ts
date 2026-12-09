/**
 * Shared contract for the canvas arcade games.
 *
 * Every game is a tiny state machine: `init` seeds the world, `update` advances
 * it by `dt` seconds, `draw` paints one frame. The host component owns the
 * canvas, the clock, the input state and the score — so a game never touches
 * the DOM and never decides when it is over.
 */

export type Input = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  fire: boolean;
  pointer: { x: number; y: number; down: boolean };
};

export type Frame = {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Seconds since the round started. */
  t: number;
  /** Delta time in seconds, clamped to a sane maximum. */
  dt: number;
  /** Current score, already multiplied by the game's scoring rule. */
  score: number;
  /** Report a new score. */
  setScore: (n: number) => void;
  /** End the round. */
  over: () => void;
  input: Input;
  /** Deterministic PRNG seeded per round. */
  rng: () => number;
};

export type ArcadeGame = {
  init: (f: Frame) => void;
  update: (f: Frame) => void;
  draw: (f: Frame) => void;
};

export type EngineName =
  | 'runner'
  | 'shooter'
  | 'stack'
  | 'breaker'
  | 'serpent'
  | 'blocks'
  | 'merge'
  | 'flight'
  | 'tiles'
  | 'moles'
  | 'aim'
  | 'balloons'
  | 'darts'
  | 'hoops'
  | 'pong'
  | 'tictactoe'
  | 'connect4'
  | 'minesweeper'
  | 'penalty'
  | 'sudoku'
  | 'catch'
  | 'math'
  | 'colour'
  | 'dodge'
  | 'odd'
  | 'lights'
  | 'sequence'
  | 'sprint'
  | 'slide'
  | 'timing'
  | 'pairs'
  | 'words'
  | 'numline'
  | 'count';

export const ENGINE_LABEL: Record<EngineName, { ar: string; en: string }> = {
  runner: { ar: 'عدّاء النيون', en: 'Neon Runner' },
  shooter: { ar: 'غزو الفضاء', en: 'Void Strike' },
  stack: { ar: 'برج السماء', en: 'Sky Stack' },
  breaker: { ar: 'كاسر الطوب', en: 'Neon Breaker' },
  serpent: { ar: 'الأفعى النيون', en: 'Neon Serpent' },
  blocks: { ar: 'مكعبات الذهب', en: 'Gold Blocks' },
  merge: { ar: '2048', en: '2048 Gold' },
  flight: { ar: 'الطيران الذهبي', en: 'Gold Flight' },
  tiles: { ar: 'بيانو الذهب', en: 'Gold Tiles' },
  moles: { ar: 'اضرب الخلد', en: 'Gold Mole' },
  aim: { ar: 'تدريب التصويب', en: 'Gold Aim' },
  balloons: { ar: 'فرقعة البالونات', en: 'Balloon Burst' },
  darts: { ar: 'السهام', en: 'Gold Darts' },
  hoops: { ar: 'السلة', en: 'Gold Hoops' },
  pong: { ar: 'بونج', en: 'Gold Pong' },
  tictactoe: { ar: 'إكس أو', en: 'Tic Tac Toe' },
  connect4: { ar: 'أربعة في صف', en: 'Four in a Row' },
  minesweeper: { ar: 'حقل الألغام', en: 'Gold Mines' },
  penalty: { ar: 'ركلات الترجيح', en: 'Gold Penalty' },
  sudoku: { ar: 'سودوكو', en: 'Gold Sudoku' },
  catch: { ar: 'جمع الذهب', en: 'Gold Catch' },
  math: { ar: 'سباق الحساب', en: 'Math Sprint' },
  colour: { ar: 'طابق اللون', en: 'Colour Match' },
  dodge: { ar: 'تفادي النيازك', en: 'Gold Dodge' },
  odd: { ar: 'اللي مختلف', en: 'Odd One Out' },
  lights: { ar: 'إطفاء الأنوار', en: 'Lights Out' },
  sequence: { ar: 'تسلسل الذهب', en: 'Gold Sequence' },
  sprint: { ar: 'سباق الأرقام', en: 'Number Sprint' },
  slide: { ar: 'البلاطات الذكية', en: 'Gold Slide' },
  timing: { ar: 'توقيت الذهب', en: 'Gold Timing' },
  pairs: { ar: 'أزواج الذهب', en: 'Gold Pairs' },
  words: { ar: 'كلمات الذهب', en: 'Gold Words' },
  numline: { ar: 'خط الأرقام', en: 'Number Line' },
  count: { ar: 'عد النقط', en: 'Gold Count' }
};

/**
 * How a game is driven on a phone. `dpad` games need discrete directions, so
 * the player gets an on-screen pad under the canvas; `tap` games work by
 * touching the canvas itself.
 */
export const ENGINE_PAD: Record<EngineName, 'dpad' | 'tap'> = {
  runner: 'tap',
  shooter: 'tap',
  stack: 'tap',
  breaker: 'tap',
  serpent: 'dpad',
  blocks: 'dpad',
  merge: 'dpad',
  flight: 'tap',
  tiles: 'tap',
  moles: 'tap',
  aim: 'tap',
  balloons: 'tap',
  darts: 'tap',
  hoops: 'tap',
  pong: 'tap',
  tictactoe: 'tap',
  connect4: 'tap',
  minesweeper: 'tap',
  penalty: 'tap',
  sudoku: 'tap',
  catch: 'dpad',
  math: 'tap',
  colour: 'tap',
  dodge: 'tap',
  odd: 'tap',
  lights: 'tap',
  sequence: 'tap',
  sprint: 'tap',
  slide: 'tap',
  timing: 'tap',
  pairs: 'tap',
  words: 'tap',
  numline: 'tap',
  count: 'tap'
};

/** Canvas height as a multiple of its width, per game shape. */
export const ENGINE_ASPECT: Record<EngineName, number> = {
  runner: 0.62,
  shooter: 0.72,
  stack: 0.86,
  breaker: 0.72,
  serpent: 0.66,
  blocks: 1.35,
  merge: 1.02,
  flight: 0.86,
  tiles: 1.25,
  moles: 1.0,
  aim: 0.9,
  balloons: 1.1,
  darts: 1.0,
  hoops: 1.05,
  pong: 0.66,
  tictactoe: 1.0,
  connect4: 0.9,
  minesweeper: 1.2,
  penalty: 1.0,
  sudoku: 1.25,
  catch: 1.1,
  math: 1.05,
  colour: 1.15,
  dodge: 0.86,
  odd: 1.12,
  lights: 1.02,
  sequence: 1.0,
  sprint: 1.06,
  slide: 1.06,
  timing: 0.74,
  pairs: 1.15,
  words: 1.0,
  numline: 0.8,
  count: 1.05
};

// ---------------------------------------------------------------------------
// Drawing helpers — kept here so every game shares one visual language.
// ---------------------------------------------------------------------------

export const GOLD = '#e8b64c';
export const GOLD_SOFT = 'rgba(232,182,76,0.18)';

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function glow(
  ctx: CanvasRenderingContext2D,
  color: string,
  blur: number,
  paint: () => void
) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  paint();
  ctx.restore();
}

/** Vertical gradient backdrop with a subtle grid, used by every game. */
export function paintBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, hue: string) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0b0d14');
  g.addColorStop(0.55, '#080a10');
  g.addColorStop(1, '#05060a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const halo = ctx.createRadialGradient(w * 0.5, h * 0.15, 0, w * 0.5, h * 0.15, h * 0.9);
  halo.addColorStop(0, hue);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  const step = 48;
  for (let x = 0; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }
}

export function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color = '#fff',
  align: CanvasTextAlign = 'center'
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px "Cairo", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
  ctx.restore();
}
