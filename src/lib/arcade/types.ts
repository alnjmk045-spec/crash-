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

export type EngineName = 'runner' | 'shooter' | 'stack' | 'breaker' | 'serpent';

export const ENGINE_LABEL: Record<EngineName, { ar: string; en: string }> = {
  runner: { ar: 'عدّاء النيون', en: 'Neon Runner' },
  shooter: { ar: 'غزو الفضاء', en: 'Void Strike' },
  stack: { ar: 'برج السماء', en: 'Sky Stack' },
  breaker: { ar: 'كاسر الطوب', en: 'Neon Breaker' },
  serpent: { ar: 'الأفعى النيون', en: 'Neon Serpent' }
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
