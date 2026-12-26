'use client';

import { useEffect, useRef } from 'react';
import { sfx } from '@/lib/sfx';

/** Pocket order of a European wheel, clockwise from the zero. */
export const EURO_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const N = EURO_ORDER.length;
const STEP = 360 / N;
const SIZE = 300;
const C = SIZE / 2;

const SPIN_MS = 5200;
const WHEEL_DEG_PER_S = 28;

function pocketColor(n: number) {
  return n === 0 ? '#0f8a52' : RED.has(n) ? '#b3162b' : '#15151b';
}

function wedge(i: number, r1: number, r2: number) {
  const a0 = ((i - 0.5) * STEP - 90) * (Math.PI / 180);
  const a1 = ((i + 0.5) * STEP - 90) * (Math.PI / 180);
  const p = (r: number, a: number) => `${(C + r * Math.cos(a)).toFixed(2)},${(C + r * Math.sin(a)).toFixed(2)}`;
  return `M${p(r1, a0)} L${p(r2, a0)} A${r2},${r2} 0 0 1 ${p(r2, a1)} L${p(r1, a1)} A${r1},${r1} 0 0 0 ${p(r1, a0)} Z`;
}

/**
 * Animated roulette wheel. The wheel turns slowly, the ball is thrown the other
 * way, loses speed on the rim and drops into the winning pocket. `spinKey`
 * changes on every new round; `result` is the number the server already settled.
 */
export default function RouletteWheel({ result, spinKey, spinning }: { result?: number; spinKey: number; spinning: boolean }) {
  const wheelRef = useRef<SVGGElement>(null);
  const ballRef = useRef<SVGGElement>(null);
  const ballDot = useRef<SVGCircleElement>(null);
  const raf = useRef<number>(0);
  const state = useRef({ wheel: 0, start: 0, lastKey: -1, settled: true, resultAngle: 0, ballEnd: 0, lastTick: -1 });

  useEffect(() => {
    let prev = performance.now();
    const s = state.current;

    function setBall(angle: number, radius: number) {
      ballRef.current?.setAttribute('transform', `rotate(${angle} ${C} ${C})`);
      ballDot.current?.setAttribute('cy', String(C - radius));
    }

    function frame(now: number) {
      const dt = (now - prev) / 1000;
      prev = now;
      s.wheel = (s.wheel + WHEEL_DEG_PER_S * dt) % 360;
      wheelRef.current?.setAttribute('transform', `rotate(${s.wheel} ${C} ${C})`);

      if (!s.settled && s.start) {
        const p = Math.min(1, (now - s.start) / SPIN_MS);
        const ease = 1 - Math.pow(1 - p, 3);
        // The ball ends fixed to the winning pocket, which has been carried by the wheel.
        const target = s.wheel + s.resultAngle;
        const turns = 360 * 7 * (1 - ease);
        const angle = target + turns;
        // Rim track until 72%, then it falls toward the pockets with a small bounce.
        const drop = p < 0.72 ? 0 : (p - 0.72) / 0.28;
        const bounce = drop > 0 && drop < 1 ? Math.sin(drop * Math.PI * 3) * 4 * (1 - drop) : 0;
        const radius = 124 - drop * 34 + bounce;
        setBall(angle, radius);
        const tickIdx = Math.floor(angle / STEP);
        if (tickIdx !== s.lastTick && p < 0.95) {
          s.lastTick = tickIdx;
          sfx.tick(0.8 + (1 - ease) * 0.6);
        }
        if (p >= 1) {
          s.settled = true;
          sfx.settle();
        }
      } else if (s.settled && s.lastKey >= 0) {
        setBall(s.wheel + s.resultAngle, 90);
      }
      raf.current = requestAnimationFrame(frame);
    }
    raf.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf.current);
  }, []);

  useEffect(() => {
    const s = state.current;
    if (spinKey === s.lastKey) return;
    s.lastKey = spinKey;
    if (spinKey < 0 || result === undefined) {
      s.settled = true;
      return;
    }
    const idx = EURO_ORDER.indexOf(result);
    s.resultAngle = (idx < 0 ? 0 : idx) * STEP;
    s.start = performance.now();
    s.settled = false;
    s.lastTick = -1;
  }, [spinKey, result]);

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="roulette-wheel-v6 mx-auto w-full max-w-[250px] sm:max-w-[320px] drop-shadow-[0_18px_30px_rgba(0,0,0,0.55)]" role="img" aria-label="Roulette wheel">
      <defs>
        <radialGradient id="rw-wood" cx="50%" cy="50%" r="50%">
          <stop offset="86%" stopColor="#5a2f12" />
          <stop offset="94%" stopColor="#8a5424" />
          <stop offset="100%" stopColor="#3a1c08" />
        </radialGradient>
        <radialGradient id="rw-hub" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#f6e3a1" />
          <stop offset="60%" stopColor="#c99a2e" />
          <stop offset="100%" stopColor="#6d4a0f" />
        </radialGradient>
        <radialGradient id="rw-ball" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#b9bfc9" />
        </radialGradient>
      </defs>
      <circle cx={C} cy={C} r={C - 2} fill="url(#rw-wood)" />
      <circle cx={C} cy={C} r={C - 12} fill="#1a0d05" />
      {/* ball track */}
      <circle cx={C} cy={C} r={126} fill="none" stroke="#0a0a0e" strokeWidth={22} />
      <circle cx={C} cy={C} r={137} fill="none" stroke="#d9b45a" strokeWidth={1.5} opacity={0.7} />
      <g ref={wheelRef}>
        {EURO_ORDER.map((n, i) => (
          <g key={n}>
            <path d={wedge(i, 62, 112)} fill={pocketColor(n)} stroke="#d9b45a" strokeWidth={0.6} />
            <text
              x={C}
              y={C - 96}
              transform={`rotate(${i * STEP} ${C} ${C})`}
              fill="#fff"
              fontSize={8.5}
              fontWeight={800}
              textAnchor="middle"
            >
              {n}
            </text>
          </g>
        ))}
        <circle cx={C} cy={C} r={62} fill="#241608" stroke="#d9b45a" strokeWidth={1.2} />
        <circle cx={C} cy={C} r={34} fill="url(#rw-hub)" />
        {[0, 90, 180, 270].map((a) => (
          <rect key={a} x={C - 2} y={C - 58} width={4} height={26} rx={2} fill="#e8c766" transform={`rotate(${a} ${C} ${C})`} />
        ))}
      </g>
      <g ref={ballRef}>
        <circle ref={ballDot} cx={C} cy={C - 96} r={5} fill="url(#rw-ball)" stroke="#6b7280" strokeWidth={0.5} />
      </g>
      {spinning && <circle cx={C} cy={C} r={C - 3} fill="none" stroke="#f6e3a1" strokeOpacity={0.15} strokeWidth={2} />}
    </svg>
  );
}
