'use client';

import { useEffect, useRef, useState } from 'react';
import { multiplierAt, toCents } from '@/lib/club/crash';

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
  const frame = useRef(0);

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

  return (
    <div className="club-crash" data-live={live ? '1' : undefined} data-over={crashPoint !== null ? '1' : undefined}>
      <div className="club-crash-history" aria-label={ar ? 'آخر النتائج' : 'Last results'}>
        {demo && <span className="club-crash-demo">{ar ? 'تجريبي' : 'Demo'}</span>}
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
        <button type="button" className="club-crash-btn" data-idle="1" onClick={onStart} disabled={!canStart || busy}>
          {ar ? 'ابدأ الجولة' : 'Start round'}
        </button>
      )}
    </div>
  );
}
