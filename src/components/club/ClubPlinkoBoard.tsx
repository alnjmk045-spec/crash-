'use client';

import { useEffect, useState } from 'react';
import { plinkoTable } from '@/lib/club/plinko';

/**
 * The club plinko board.
 *
 * The pyramid, the pegs and the buckets are drawn from the same table the
 * server pays from: the bucket multipliers on the board are the ones in
 * lib/club/games.ts, so a bucket never advertises a number the engine does not
 * pay. The ball follows the path the server returned, one peg at a time, and
 * settles into the bucket that path ends in.
 */

type Props = {
  rows: number;
  risk: string;
  /** The settled round, when there is one. */
  result: { bucket: number; multiplier: number; path: string[]; table: number[] } | null;
  busy: boolean;
  lang: 'ar' | 'en';
  onDrop: () => void;
  canDrop: boolean;
};

const W = 100;

/** Peg positions: row i has i + 1 pegs, centred. */
function peg(i: number, j: number, rows: number) {
  const rowY = 8 + (i * 78) / rows;
  const span = (i / rows) * 86;
  const step = i === 0 ? 0 : span / i;
  const x = W / 2 - span / 2 + j * step;
  return { x, y: rowY };
}

/** Where the ball sits after `n` decisions, at peg row n. */
function ballAt(path: string[], n: number, rows: number) {
  const rights = path.slice(0, n).filter((d) => d === 'R').length;
  const rowY = 8 + (n * 78) / rows;
  const span = (n / rows) * 86;
  const step = n === 0 ? 0 : span / n;
  const x = W / 2 - span / 2 + rights * step;
  return { x, y: rowY };
}

export function ClubPlinkoBoard({ rows, risk, result, busy, lang, onDrop, canDrop }: Props) {
  const ar = lang === 'ar';
  // The board always shows the real table for the rows and risk in play, not
  // only after a drop, so a bucket never advertises a number the engine does
  // not pay.
  const table = result?.table ?? plinkoTable(rows, risk);
  const path = result?.path ?? [];
  const [step, setStep] = useState(0);

  // Walk the ball down the path the server returned, one peg at a time.
  useEffect(() => {
    if (!result) {
      setStep(0);
      return;
    }
    setStep(0);
    let n = 0;
    const timer = window.setInterval(() => {
      n += 1;
      setStep(n);
      if (n >= path.length) window.clearInterval(timer);
    }, Math.max(70, 900 / Math.max(path.length, 1)));
    return () => window.clearInterval(timer);
  }, [result, path.length]);

  const ball = result ? ballAt(path, Math.min(step, path.length), rows) : null;
  const landed = result && step >= path.length ? result.bucket : -1;

  return (
    <div className="club-plinko" data-busy={busy ? '1' : undefined}>
      <div className="club-plinko-head">
        <span className="club-plinko-meta">
          {rows} {ar ? 'صفوف' : 'rows'} · {risk === 'low' ? (ar ? 'مخاطرة منخفضة' : 'low risk') : risk === 'high' ? (ar ? 'مخاطرة عالية' : 'high risk') : ar ? 'مخاطرة متوسطة' : 'medium risk'}
        </span>
        {/* The round settles the moment it is dropped, so the multiplier is
            held back until the ball has walked to its bucket: showing it first
            tells the player the answer before they watch the ball land. */}
        {result && step >= path.length && (
          <span className="club-plinko-out" data-win={result.multiplier >= 1 ? '1' : '0'}>
            {result.multiplier.toFixed(2)}×
          </span>
        )}
      </div>

      <div className="club-plinko-stage">
        <svg viewBox="0 0 100 100" className="club-plinko-svg" role="img" aria-label={ar ? 'لوحة بلينكو' : 'Plinko board'}>
          {Array.from({ length: rows }, (_, i) =>
            Array.from({ length: i + 1 }, (_, j) => {
              const p = peg(i, j, rows);
              return <circle key={`${i}-${j}`} cx={p.x} cy={p.y} r="0.9" className="club-plinko-peg" />;
            })
          )}
          {ball && <circle cx={ball.x} cy={ball.y} r="1.9" className="club-plinko-ball" />}
        </svg>

        {/* Seventeen buckets across a 390 screen leave about nineteen pixels
            each, so the row carries the numbers alone and the sign is named
            once: a cell that clipped its own "x" made the two biggest payouts
            read as flat numbers. */}
        <div className="club-plinko-legend">{ar ? 'المضاعف ×' : 'Multiplier ×'}</div>
        <div className="club-plinko-buckets">
          {table.map((m, i) => (
            <span
              key={i}
              className="club-plinko-bucket"
              data-hot={m >= 5 ? '1' : m >= 1 ? '2' : '0'}
              data-landed={landed === i ? '1' : '0'}
              // A wide table takes one step down in type so no cell clips.
              style={table.length >= 17 ? { fontSize: '10px' } : undefined}
            >
              {m ? m : '—'}
            </span>
          ))}
        </div>
      </div>

      <button type="button" className="club-plinko-btn" onClick={onDrop} disabled={!canDrop || busy}>
        {busy ? (ar ? 'الكرة في الطريق…' : 'Ball dropping…') : ar ? 'أفلت الكرة' : 'Drop the ball'}
      </button>
    </div>
  );
}
