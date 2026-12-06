'use client';

import { useEffect, useState } from 'react';
import { money } from '@/lib/client';

/**
 * The club mines board.
 *
 * The engine settles one round: the player names the cells to reveal, the
 * server places the mines, decides which cells are revealed and pays the fair
 * odds if none of them is a mine. So the board is exactly that and nothing
 * more. Every one of the twenty five cells is a cell the engine can settle, the
 * tap chooses which cells to reveal, and the reveal button sends that choice.
 * There is no cell that only looks tappable, and no cash-out button the engine
 * cannot honour.
 */

type Props = {
  mines: number;
  /** How many cells the current selection holds. */
  picks: number;
  result: { chosen: number[]; minePositions: number[]; hitMine: boolean } | null;
  multiplier: number;
  payout: number;
  currency: string;
  busy: boolean;
  lang: 'ar' | 'en';
  onPick: (count: number) => void;
  onPlay: () => void;
  canPlay: boolean;
};

const CELLS = 25;

export function ClubMinesBoard({ mines, picks, result, multiplier, payout, currency, busy, lang, onPick, onPlay, canPlay }: Props) {
  const ar = lang === 'ar';
  const [selected, setSelected] = useState<number[]>([]);
  const maxPicks = Math.max(1, CELLS - mines);

  // The board owns the selection, so it is the one that tells the client how
  // many cells are in play. On mount that is none: the client's default picks
  // must never be sent as a choice the player did not make.
  useEffect(() => {
    onPick(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A settled round opens the board; the next round starts from an empty
  // selection, and a selection the new mine count cannot settle is trimmed
  // rather than sent.
  useEffect(() => {
    if (result) {
      setSelected([]);
      onPick(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  useEffect(() => {
    if (selected.length > maxPicks) {
      const trimmed = selected.slice(0, maxPicks);
      setSelected(trimmed);
      onPick(trimmed.length);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxPicks]);

  function tap(cell: number) {
    if (result || busy) return;
    const has = selected.includes(cell);
    let next: number[];
    if (has) next = selected.filter((c) => c !== cell);
    else if (selected.length >= maxPicks) return;
    else next = [...selected, cell];
    setSelected(next);
    onPick(next.length);
  }

  const minesSet = new Set(result?.minePositions ?? []);
  const chosenSet = new Set(result?.chosen ?? []);

  function cellState(cell: number): 'idle' | 'picked' | 'gem' | 'mine' | 'mine-open' {
    if (!result) return selected.includes(cell) ? 'picked' : 'idle';
    if (minesSet.has(cell) && chosenSet.has(cell)) return 'mine';
    if (minesSet.has(cell)) return 'mine-open';
    if (chosenSet.has(cell)) return 'gem';
    return 'idle';
  }

  return (
    <div className="club-mines" data-busy={busy ? '1' : undefined}>
      <div className="club-mines-head">
        <span className="club-mines-meta">
          {mines} {ar ? 'ألغام' : 'mines'} · {picks}/{maxPicks} {ar ? 'مختار' : 'picked'}
        </span>
        {result && (
          <span className="club-mines-out" data-win={result.hitMine ? '0' : '1'}>
            {result.hitMine ? (ar ? 'لغم' : 'mine') : `${multiplier.toFixed(2)}×`}
          </span>
        )}
      </div>

      <div className="club-mines-grid" role="grid" aria-label={ar ? 'شبكة الألغام' : 'Mines board'}>
        {Array.from({ length: CELLS }, (_, cell) => {
          const state = cellState(cell);
          return (
            <button
              key={cell}
              type="button"
              role="gridcell"
              className="club-mines-cell"
              data-state={state}
              aria-label={`${ar ? 'خلية' : 'cell'} ${cell + 1}`}
              aria-pressed={state === 'picked'}
              disabled={Boolean(result) || busy}
              onClick={() => tap(cell)}
            >
              {state === 'mine' ? '💥' : state === 'mine-open' ? '💣' : state === 'gem' ? '💎' : ''}
            </button>
          );
        })}
      </div>

      {result && (
        <div className="club-mines-foot" data-win={result.hitMine ? '0' : '1'}>
          {result.hitMine
            ? ar
              ? 'اخترت خلية فيها لغم.'
              : 'One of your cells held a mine.'
            : ar
              ? `كشفت ${result.chosen.length === 2 ? 'خليتين' : `${result.chosen.length} خلية`} بلا لغم.`
              : `You opened ${result.chosen.length} cells without a mine.`}
          {!result.hitMine && payout > 0 ? ` · ${money(payout, currency, ar ? 'ar-EG' : 'en-US')}` : ''}
        </div>
      )}

      {result && (
        <div className="club-mines-next">
          {ar ? 'انتهت الجولة. اختر خلايا جديدة لتبدأ الجولة التالية.' : 'Round over. Pick new cells for the next round.'}
        </div>
      )}

      <button type="button" className="club-mines-btn" onClick={onPlay} disabled={!canPlay || busy}>
        {busy ? (ar ? 'جاري الكشف…' : 'Opening…') : ar ? 'اكشف الخلايا' : 'Reveal the cells'}
      </button>
    </div>
  );
}
