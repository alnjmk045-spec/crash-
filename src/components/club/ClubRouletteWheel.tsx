'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * The club roulette wheel. It is drawn from the same 37-pocket European order
 * the server settles on, and the ball lands on the number the server returned —
 * the animation only ever illustrates a result that already exists.
 */

const ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7,
  28, 12, 35, 3, 26
];

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const STEP = 360 / ORDER.length;
const SPIN_MS = 2800;

function pocketFill(n: number) {
  if (n === 0) return '#1f8f5f';
  return RED.has(n) ? '#b8232f' : '#15151c';
}

function sector(i: number) {
  const a0 = ((i * STEP - 90) * Math.PI) / 180;
  const a1 = (((i + 1) * STEP - 90) * Math.PI) / 180;
  const R = 96;
  const r = 66;
  const p = (rad: number, a: number) => `${100 + rad * Math.cos(a)} ${100 + rad * Math.sin(a)}`;
  return `M ${p(R, a0)} A ${R} ${R} 0 0 1 ${p(R, a1)} L ${p(r, a1)} A ${r} ${r} 0 0 0 ${p(r, a0)} Z`;
}

export function ClubRouletteWheel({ target, spinning }: { target: number | null; spinning: boolean }) {
  const [rot, setRot] = useState(0);
  const [ball, setBall] = useState(0);
  const [landed, setLanded] = useState<number | null>(null);
  const rotRef = useRef(0);

  useEffect(() => {
    if (target === null) {
      setLanded(null);
      setBall(0);
      return;
    }
    setLanded(null);

    const idx = ORDER.indexOf(target);
    const centre = idx * STEP + STEP / 2;
    // Bring the winning pocket up under the pointer, four turns away.
    let final = rotRef.current - (rotRef.current % 360) + 360 * 4 - centre;
    while (final < rotRef.current + 360 * 3) final += 360;
    rotRef.current = final;
    setRot(final);
    setBall(-360 * 3);

    const t = window.setTimeout(() => {
      setLanded(target);
      setBall(0);
    }, SPIN_MS - 200);
    return () => window.clearTimeout(t);
  }, [target]);

  const busy = landed === null && target !== null;

  return (
    <div className="club-wheel">
      <div className="club-wheel-pointer" aria-hidden />
      <svg viewBox="0 0 200 200" className="club-wheel-svg" role="img" aria-label="Roulette wheel">
        <defs>
          <radialGradient id="club-wheel-rim" cx="50%" cy="42%" r="60%">
            <stop offset="0%" stopColor="#f6e08a" />
            <stop offset="55%" stopColor="#c8a23a" />
            <stop offset="100%" stopColor="#6b5216" />
          </radialGradient>
          <radialGradient id="club-wheel-hub" cx="50%" cy="38%" r="65%">
            <stop offset="0%" stopColor="#23232d" />
            <stop offset="100%" stopColor="#0a0a0e" />
          </radialGradient>
        </defs>

        <circle cx="100" cy="100" r="99" fill="url(#club-wheel-rim)" />
        <circle cx="100" cy="100" r="92" fill="#0d0d12" />

        <g
          style={{
            transform: `rotate(${rot}deg)`,
            transformOrigin: '100px 100px',
            transition: `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.86, 0.14, 1)`
          }}
        >
          {ORDER.map((n, i) => {
            const mid = i * STEP + STEP / 2 - 90;
            return (
              <g key={`${n}-${i}`}>
                <path d={sector(i)} fill={pocketFill(n)} stroke="rgba(240,205,92,0.35)" strokeWidth="0.4" />
                <text
                  x="100"
                  y="18"
                  fill={n === 0 ? '#eafff4' : '#f4e7c3'}
                  fontSize="6.2"
                  fontWeight="700"
                  textAnchor="middle"
                  transform={`rotate(${mid + 90} 100 100)`}
                >
                  {n}
                </text>
              </g>
            );
          })}
        </g>

        {/* the ball rides the rim and always settles at the top, where the
            winning pocket has been brought under the pointer */}
        <g
          style={{
            transform: `rotate(${ball}deg)`,
            transformOrigin: '100px 100px',
            transition: `transform ${SPIN_MS + 400}ms cubic-bezier(0.16, 0.9, 0.12, 1)`
          }}
        >
          <circle cx="100" cy="28" r="3.4" fill="#fff8e1" stroke="rgba(0,0,0,0.4)" strokeWidth="0.5" />
        </g>

        <circle cx="100" cy="100" r="40" fill="url(#club-wheel-hub)" stroke="rgba(240,205,92,0.45)" strokeWidth="0.8" />
        <text
          x="100"
          y="106"
          textAnchor="middle"
          fontSize={landed === null ? 13 : 30}
          fontWeight="900"
          fill={landed === null ? 'rgba(240,205,92,0.5)' : '#f6e08a'}
        >
          {landed === null ? (busy || spinning ? '···' : '') : landed}
        </text>
        {landed !== null && (
          <text x="100" y="122" textAnchor="middle" fontSize="6" fill="rgba(255,255,255,0.55)" letterSpacing="1">
            {landed === 0 ? 'ZERO' : RED.has(landed) ? 'RED' : 'BLACK'}
          </text>
        )}
      </svg>
    </div>
  );
}
