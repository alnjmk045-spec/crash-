/**
 * Casino sound effects, synthesized with the Web Audio API (no audio files).
 * One shared on/off switch, stored under the same key the older boards use.
 * Everything is a no-op on the server or when audio is blocked.
 */

const KEY = 'fortress_sound';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function soundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* private mode */
  }
}

type ToneOpts = { freq: number; ms: number; type?: OscillatorType; gain?: number; delay?: number; slideTo?: number };

function tone({ freq, ms, type = 'sine', gain = 0.08, delay = 0, slideTo }: ToneOpts) {
  const a = audio();
  if (!a || !soundEnabled()) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + ms / 1000);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + ms / 1000 + 0.02);
}

/** Short burst of filtered noise: card swish, chip clatter. */
function noise(ms: number, { gain = 0.06, freq = 2400, delay = 0 }: { gain?: number; freq?: number; delay?: number } = {}) {
  const a = audio();
  if (!a || !soundEnabled()) return;
  const len = Math.max(1, Math.floor((a.sampleRate * ms) / 1000));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = a.createGain();
  const t0 = a.currentTime + delay;
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t0);
}

export const sfx = {
  /** Bet placed: two chips clacking. */
  chip() {
    tone({ freq: 1900, ms: 45, type: 'triangle', gain: 0.07 });
    tone({ freq: 1300, ms: 60, type: 'triangle', gain: 0.06, delay: 0.05 });
    noise(40, { freq: 3500, gain: 0.04 });
  },
  /** Card dealt onto the felt. */
  deal() {
    noise(90, { freq: 1800, gain: 0.07 });
    tone({ freq: 240, ms: 60, type: 'sine', gain: 0.03, slideTo: 140 });
  },
  /** Card turned face up. */
  flip() {
    noise(70, { freq: 3000, gain: 0.05 });
  },
  /** Roulette ball passing a pocket divider, or a plinko peg. */
  tick(pitch = 1) {
    tone({ freq: 1500 * pitch, ms: 25, type: 'square', gain: 0.025 });
  },
  /** Slot reel locking in. */
  reelStop() {
    tone({ freq: 180, ms: 90, type: 'sine', gain: 0.1, slideTo: 90 });
    noise(50, { freq: 900, gain: 0.05 });
  },
  /** Spinning whoosh. */
  spin() {
    tone({ freq: 220, ms: 500, type: 'sawtooth', gain: 0.03, slideTo: 700 });
  },
  /** Ball dropping into the pocket. */
  settle() {
    tone({ freq: 900, ms: 50, type: 'triangle', gain: 0.08, slideTo: 500 });
    tone({ freq: 700, ms: 70, type: 'triangle', gain: 0.07, delay: 0.07, slideTo: 420 });
    noise(80, { freq: 1500, gain: 0.05, delay: 0.03 });
  },
  /** Rising crash multiplier tick. */
  climb(mult: number) {
    tone({ freq: 300 + Math.min(900, mult * 60), ms: 40, type: 'triangle', gain: 0.03 });
  },
  boom() {
    noise(500, { freq: 300, gain: 0.18 });
    tone({ freq: 160, ms: 450, type: 'sawtooth', gain: 0.09, slideTo: 40 });
  },
  /** Incoming chat message: soft two-note ping. */
  message() {
    tone({ freq: 880, ms: 110, type: 'sine', gain: 0.06 });
    tone({ freq: 1320, ms: 160, type: 'sine', gain: 0.05, delay: 0.09 });
  },
  /** Win jingle; bigger multiplier plays a longer run of notes. */
  win(multiplier = 2) {
    const notes = multiplier >= 20 ? [523, 659, 784, 1047, 1319, 1568] : multiplier >= 5 ? [523, 659, 784, 1047] : [587, 784];
    notes.forEach((f, i) => tone({ freq: f, ms: 180, type: 'triangle', gain: 0.07, delay: i * 0.09 }));
    for (let i = 0; i < Math.min(8, notes.length * 2); i++) noise(35, { freq: 4200, gain: 0.03, delay: 0.05 + i * 0.06 });
  },
  lose() {
    tone({ freq: 300, ms: 220, type: 'sine', gain: 0.06, slideTo: 150 });
  },
  /** Thunder crack then rumble (Olympus lightning orbs). */
  thunder() {
    noise(140, { freq: 5000, gain: 0.16 });
    noise(900, { freq: 140, gain: 0.2, delay: 0.08 });
    tone({ freq: 90, ms: 800, type: 'sawtooth', gain: 0.07, delay: 0.08, slideTo: 35 });
  },
  /** Glassy gem chime, pitch rises with step (Crystal). */
  chime(step = 0) {
    const base = 880 * Math.pow(1.122, step);
    tone({ freq: base, ms: 260, type: 'sine', gain: 0.06 });
    tone({ freq: base * 1.5, ms: 320, type: 'sine', gain: 0.04, delay: 0.04 });
    tone({ freq: base * 2.01, ms: 380, type: 'triangle', gain: 0.025, delay: 0.08 });
  }
};
