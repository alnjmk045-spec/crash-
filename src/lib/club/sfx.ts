'use client';

/**
 * Club round sounds, synthesised in the browser so the club ships no audio
 * assets. A tick when a round starts, a three-note rise on a win, a falling
 * pair on a loss. The preference is per browser and defaults to on; the play
 * header carries the toggle.
 */

const KEY = 'fortress_club_sound';
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function sfxEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSfxEnabled(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* storage disabled: the toggle still works for this session */
  }
}

function blip(freq: number, at: number, dur: number, gain: number, type: OscillatorType) {
  const c = audio();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = c.currentTime + at;
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    /* audio is a nicety, never a failure path */
  }
}

export function sfxTick() {
  if (!sfxEnabled()) return;
  blip(320, 0, 0.06, 0.03, 'square');
}

export function sfxWin() {
  if (!sfxEnabled()) return;
  [523.25, 659.25, 783.99].forEach((f, i) => blip(f, i * 0.075, 0.18, 0.045, 'triangle'));
}

export function sfxLose() {
  if (!sfxEnabled()) return;
  blip(196, 0, 0.18, 0.032, 'sine');
  blip(146.83, 0.09, 0.22, 0.028, 'sine');
}
