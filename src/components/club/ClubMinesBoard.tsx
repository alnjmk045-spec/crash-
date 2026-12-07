'use client';

import { money } from '@/lib/client';
import { Ratio } from '@/components/Ratio';
import { MINES_CELLS } from '@/lib/club/mines';

/**
 * The club mines board, as a round with a life of its own.
 *
 * The engine holds the stake while the board is open, so every tap here is a
 * real action the server settles: one tap opens one cell, a safe cell raises
 * the multiplier on the cells still in play, a mine ends the round, and the
 * cash-out button takes the board at what the open cells are worth. There is no
 * cell that only looks tappable and no button the engine cannot honour.
 *
 * The mine positions arrive only once the round is over, so nothing on this
 * board can reveal the answer while the player is still deciding.
 */

export type MinesRoundView = {
  id: string;
  stake: number;
  status: string;
  mines: number;
  revealed: number[];
  multiplier: number;
  payout: number;
  minePositions: number[] | null;
  hitMine: boolean;
  cleared: boolean;
  cashedOut: boolean;
  safeLeft: number;
};

type Props = {
  round: MinesRoundView | null;
  currency: string;
  busy: boolean;
  lang: 'ar' | 'en';
  canStart: boolean;
  onStart: () => void;
  onReveal: (cell: number) => void;
  onCashOut: () => void;
};

export function ClubMinesBoard({ round, currency, busy, lang, canStart, onStart, onReveal, onCashOut }: Props) {
  const ar = lang === 'ar';
  const open = round?.status === 'PENDING';
  const over = Boolean(round) && !open;
  const revealed = round?.revealed ?? [];
  const revealedSet = new Set(revealed);
  const minesSet = new Set(over && round?.minePositions ? round.minePositions : []);
  const safe = round ? Math.max(0, MINES_CELLS - round.mines) : MINES_CELLS - 3;
  const multiplier = round?.multiplier ?? 1;
  const cashValue = round ? Math.floor(round.stake * multiplier) : 0;

  function cellState(cell: number): 'idle' | 'gem' | 'mine' | 'mine-open' {
    if (revealedSet.has(cell)) return minesSet.has(cell) ? 'mine' : 'gem';
    if (minesSet.has(cell)) return 'mine-open';
    return 'idle';
  }

  return (
    <div className="club-mines" data-busy={busy ? '1' : undefined} data-open={open ? '1' : undefined}>
      <div className="club-mines-head">
        <span className="club-mines-meta">
          {round ? round.mines : 3} {ar ? 'ألغام' : 'mines'} ·{' '}
          <bdi dir="ltr">
            <Ratio a={revealed.length} b={safe} />
          </bdi>{' '}
          {ar ? 'مفتوح' : 'open'}
        </span>
        <span className="club-mines-out" data-win={over && (round?.hitMine ?? false) ? '0' : '1'}>
          {multiplier.toFixed(2)}×
        </span>
      </div>

      <div className="club-mines-grid" role="grid" aria-label={ar ? 'شبكة الألغام' : 'Mines board'}>
        {Array.from({ length: MINES_CELLS }, (_, cell) => {
          const state = cellState(cell);
          return (
            <button
              key={cell}
              type="button"
              role="gridcell"
              className="club-mines-cell"
              data-state={state}
              aria-label={`${ar ? 'خلية' : 'cell'} ${cell + 1}`}
              aria-disabled={!open || busy}
              disabled={!open || busy}
              onClick={() => onReveal(cell)}
            >
              {state === 'mine' ? '💥' : state === 'mine-open' ? '💣' : state === 'gem' ? '💎' : ''}
            </button>
          );
        })}
      </div>

      {open ? (
        <button type="button" className="club-mines-cash" onClick={onCashOut} disabled={busy}>
          <span>{busy ? (ar ? 'جاري السحب…' : 'Cashing out…') : ar ? 'اسحب' : 'Cash out'}</span>
          <bdi dir="ltr">{money(cashValue, currency, ar ? 'ar-EG' : 'en-US')}</bdi>
        </button>
      ) : (
        <button type="button" className="club-mines-btn" onClick={onStart} disabled={!canStart || busy}>
          {busy
            ? ar
              ? 'جاري فتح اللوحة…'
              : 'Opening the board…'
            : round
              ? ar
                ? 'جولة جديدة'
                : 'New round'
              : ar
                ? 'ابدأ الجولة'
                : 'Start the round'}
        </button>
      )}

      {over && round ? (
        <div className="club-mines-foot" data-win={round.payout > 0 ? '1' : '0'}>
          {round.hitMine
            ? ar
              ? 'كانت خلية فيها لغم. الجولة انتهت.'
              : 'One of those cells held a mine. Round over.'
            : round.cleared
              ? ar
                ? `كشفت كل الخلايا الآمنة عند ${multiplier.toFixed(2)}×.`
                : `You cleared every safe cell at ${multiplier.toFixed(2)}×.`
              : ar
                ? `سحبت عند ${multiplier.toFixed(2)}×.`
                : `You cashed out at ${multiplier.toFixed(2)}×.`}
          {round.payout > 0 ? ` · ${money(round.payout, currency, ar ? 'ar-EG' : 'en-US')}` : ''}
        </div>
      ) : null}

      {open ? (
        <div className="club-mines-next">
          {ar
            ? `كل خلية آمنة ترفع العائد. عندك ${safe - revealed.length} خلية آمنة لسه.`
            : `${safe - revealed.length} safe cells left. Every one of them raises the multiplier.`}
        </div>
      ) : null}
    </div>
  );
}
