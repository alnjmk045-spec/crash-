'use client';

import { useEffect, useRef, useState } from 'react';
import { msToReach, multiplierAt, toCents } from '@/lib/club/crash';

/**
 * The club crash board.
 *
 * The multiplier owns the screen and is the only thing that moves. It is drawn
 * with the same curve the server prices a press against (lib/club/crash.ts), so
 * the number on screen is the number that gets paid. The cash-out button sits
 * at the bottom of the board, under the thumb, live from the first frame.
 *
 * The board never knows the crash point while the round is running: the server
 * only reveals it once the round is over. So the rise climbs until either the
 * player presses or the round comes back settled from the server, and only then
 * does the crash point appear.
 */

type Props = {
  /** The live round, or null when the board is idle. */
  round: { id: string; stake: number; startedAt: string } | null;
  /** Set once the round is over, by the server. */
  crashPoint: number | null;
  payout: number | null;
  won: boolean | null;
  /** The player's own last crash points, newest first. */
  history: number[];
  busy: boolean;
  lang: 'ar' | 'en';
  onCashOut: () => void;
  onStart: () => void;
  canStart: boolean;
  /** A demo round: no wallet, no round row, the crash point drawn in the browser. */
  demo: boolean;
};

export function ClubCrashBoard({
  round,
  crashPoint,
  payout,
  won,
  history,
  busy,
  lang,
  onCashOut,
  onStart,
  canStart,
  demo
}: Props) {
  const ar = lang === 'ar';
  const startedMs = round ? Date.parse(round.startedAt) : 0;
  const [elapsed, setElapsed] = useState(0);
  const [held, setHeld] = useState(false);
  const frame = useRef(0);

  // The break stays on screen for a beat before the next round can start, so
  // the player actually sees where the line stopped.
  useEffect(() => {
    if (crashPoint === null) {
      setHeld(false);
      return;
    }
    setHeld(true);
    const t = window.setTimeout(() => setHeld(false), 1400);
    return () => window.clearTimeout(t);
  }, [crashPoint]);

  useEffect(() => {
    if (!round || crashPoint !== null) return;
    let last = 0;
    const tick = (t: number) => {
      // Thirty frames a second is enough for a number and keeps the phone cool.
      if (t - last > 32) {
        last = t;
        setElapsed(Date.now() - startedMs);
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [round, crashPoint, startedMs]);

  const live = Boolean(round) && crashPoint === null;
  const shown = live ? multiplierAt(elapsed) : crashPoint ?? 1;
  const value = live ? toCents(shown) : shown;

  // The curve is drawn from the same function the server prices against, so the
  // line and the number can never disagree. The window grows with the round so
  // a long climb does not flatten into the floor.
  const spanMs = Math.max(8000, Math.min(120000, elapsed * 1.15 || 8000));
  const topMult = Math.max(2, shown * 1.12);
  const point = (ms: number) => ({
    x: Math.min(100, (ms / spanMs) * 100),
    y: 60 - Math.min(60, (multiplierAt(ms) / topMult) * 60)
  });
  let path = '';
  if (round) {
    const stepMs = Math.max(60, spanMs / 160);
    const endMs = live ? elapsed : msToReach(crashPoint ?? 1);
    for (let ms = 0; ms <= endMs; ms += stepMs) {
      const p = point(ms);
      path += `${path ? ' L' : 'M'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
    }
    const end = point(endMs);
    path += ` L ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  }
  const head = round ? point(live ? elapsed : msToReach(crashPoint ?? 1)) : null;

  return (
    <div className="club-crash" data-live={live ? '1' : undefined} data-over={crashPoint !== null ? '1' : undefined}>
      {demo && <span className="club-crash-demo">{ar ? 'تجريبي' : 'Demo'}</span>}
      <div className="club-crash-history" aria-label={ar ? 'آخر النتائج' : 'Last results'}>
        {history.length === 0 ? (
          <span className="club-crash-history-empty">{ar ? 'آخر النتائج تظهر هنا' : 'Your last results appear here'}</span>
        ) : (
          history.slice(0, 8).map((m, i) => (
            <span key={`${m}-${i}`} className="club-crash-chip" data-hot={m >= 10 ? '1' : '0'}>
              {m.toFixed(2)}×
            </span>
          ))
        )}
      </div>

      <div className="club-crash-chart">
        <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="club-crash-svg" role="img" aria-label={ar ? 'منحنى الجولة' : 'Round curve'}>
          {[15, 30, 45].map((y) => (
            <line key={y} x1="0" y1={y} x2="100" y2={y} className="club-crash-grid" vectorEffect="non-scaling-stroke" />
          ))}
          {[25, 50, 75].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="60" className="club-crash-grid" vectorEffect="non-scaling-stroke" />
          ))}
          {path && <path d={path} className="club-crash-curve" vectorEffect="non-scaling-stroke" />}
          {head && <circle cx={head.x} cy={head.y} r="1.6" className="club-crash-head" />}
        </svg>
        {head && (
          <span
            className="club-crash-headlabel"
            style={{
              left: `${head.x}%`,
              top: `${(head.y / 60) * 100}%`,
              // The label sits at the head but always inside the box, so a head
              // at the top of the scale or at the right edge stays readable.
              transform: head.x > 55 ? 'translate(-105%, -50%)' : 'translate(6%, -50%)'
            }}
          >
            {value.toFixed(2)}×
          </span>
        )}
      </div>

      <div className="club-crash-value" aria-live="polite">
        {value.toFixed(2)}
        <span className="club-crash-x">×</span>
      </div>

      {crashPoint !== null ? (
        <div className="club-crash-line" data-tone={won ? 'win' : 'lose'}>
          {won
            ? ar
              ? `خرجت عند ${(payout !== null ? payout / 100 : 0).toFixed(2)}`
              : `Cashed out at ${payout !== null ? (payout / 100).toFixed(2) : '0.00'}`
            : ar
              ? `انهار عند ${crashPoint.toFixed(2)}×`
              : `Crashed at ${crashPoint.toFixed(2)}×`}
        </div>
      ) : (
        <div className="club-crash-line">{live ? (ar ? 'اضغط للخروج في أي لحظة' : 'Press to cash out any time') : ar ? 'ابدأ الجولة' : 'Start a round'}</div>
      )}

      {live ? (
        <button type="button" className="club-crash-btn" onClick={onCashOut} disabled={busy}>
          {ar ? `اخرج عند ${toCents(multiplierAt(elapsed)).toFixed(2)}×` : `Cash out ${toCents(multiplierAt(elapsed)).toFixed(2)}×`}
        </button>
      ) : (
        <button type="button" className="club-crash-btn" data-idle="1" onClick={onStart} disabled={!canStart || busy || held}>
          {ar ? 'ابدأ الجولة' : 'Start round'}
        </button>
      )}
    </div>
  );
}
