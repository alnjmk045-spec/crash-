'use client';

import type { CSSProperties } from 'react';
import { ROULETTE_CELLS, type RouletteCell } from '@/lib/club/bets';

/**
 * The club roulette betting cloth.
 *
 * It is drawn from ROULETTE_CELLS in lib/club/bets.ts, which is the same table
 * the play route validates against, so every square on this cloth is a bet the
 * engine settles. There are no intersection squares: the engine has no split,
 * street, corner or line payouts, and a square that looks tappable must work.
 *
 * Wide screens get the real table: the zero on the left spanning three rows,
 * the numbers in twelve columns of three, the 2-to-1 column down the right
 * edge, the dozens under the numbers and the even-money row under that. On a
 * phone the number block is turned a quarter turn so the twelve columns run as
 * twelve rows, which keeps the order and the colours honest and keeps every
 * square big enough to hit with a thumb.
 */

type Props = {
  betType: string;
  number: number;
  onPick: (betType: string, number: number) => void;
  busy: boolean;
  lang: 'ar' | 'en';
};

const BY_ID = new Map(ROULETTE_CELLS.map((c) => [c.id, c]));
const cell = (id: string) => BY_ID.get(id) as RouletteCell;

/** Number at cloth row r (0 = top) and column c (0 = leftmost of the twelve). */
const numberAt = (r: number, c: number) => 1 + c * 3 + (2 - r);

export function ClubRouletteCloth({ betType, number, onPick, busy, lang }: Props) {
  const ar = lang === 'ar';

  const label = (c: RouletteCell) => {
    if (c.betType === 'number' || c.betType === 'green') return String(c.number ?? 0);
    if (c.betType.startsWith('column')) return '2:1';
    return ar ? c.labelAr : c.labelEn;
  };

  const isOn = (c: RouletteCell) => c.betType === betType && (c.betType !== 'number' || c.number === number);

  const toneWord = (c: RouletteCell) =>
    c.tone === 'red' ? (ar ? 'أحمر' : 'red') : c.tone === 'black' ? (ar ? 'أسود' : 'black') : '';

  const renderCell = (c: RouletteCell, style: CSSProperties, kind?: 'gem' | 'col') => {
    const active = isOn(c);
    const tone = toneWord(c);
    const aria = tone ? `${label(c)} ${tone}` : label(c);
    return (
      <button
        key={`${kind ?? 'cell'}-${c.id}-${style.gridRow ?? ''}-${style.gridColumn ?? ''}`}
        type="button"
        className={`club-cloth-cell${kind === 'col' ? ' club-cloth-cell--col' : ''}${
          kind === 'gem' ? ' club-cloth-cell--gem' : ''
        }`}
        style={style}
        data-tone={c.tone}
        data-on={active ? 'true' : 'false'}
        disabled={busy}
        aria-pressed={active}
        aria-label={aria}
        onClick={() => onPick(c.betType, c.number ?? -1)}
      >
        {kind === 'gem' ? <span className="club-cloth-gem" aria-hidden /> : label(c)}
        {active && <span className="club-cloth-chip" aria-hidden />}
      </button>
    );
  };

  const wide = (
    <div className="club-cloth club-cloth--wide" role="group" aria-label={ar ? 'طاولة الرهان' : 'Betting table'}>
      {renderCell(cell('zero'), { gridColumn: '1', gridRow: '1 / span 3' })}
      {[0, 1, 2].map((r) =>
        Array.from({ length: 12 }, (_, c) =>
          renderCell(cell(`n${numberAt(r, c)}`), { gridColumn: String(c + 2), gridRow: String(r + 1) })
        )
      )}
      {[0, 1, 2].map((r) => renderCell(cell(`col${3 - r}`), { gridColumn: '14', gridRow: String(r + 1) }, 'col'))}
      {['dozen1', 'dozen2', 'dozen3'].map((id, i) =>
        renderCell(cell(id), { gridColumn: `${2 + i * 4} / span 4`, gridRow: '4' })
      )}
      {['low', 'even', 'red', 'black', 'odd', 'high'].map((id, i) =>
        renderCell(
          cell(id),
          { gridColumn: `${2 + i * 2} / span 2`, gridRow: '5' },
          id === 'red' || id === 'black' ? 'gem' : undefined
        )
      )}
    </div>
  );

  // On a phone the cloth keeps its grouping instead of turning into a number
  // pad: one row is one cloth column, so row one is 1 4 7 ... 34 and the 2:1
  // cell pinned to its right covers exactly that row. Twelve columns do not fit
  // a phone, so the number block scrolls sideways and the 2:1 cells stay put.
  const narrow = (
    <div className="club-cloth club-cloth--narrow" role="group" aria-label={ar ? 'طاولة الرهان' : 'Betting table'}>
      <div className="club-cloth-strip">
        <div className="club-cloth-strip-grid">
          {renderCell(cell('zero'), { gridColumn: '1', gridRow: '1 / span 3' })}
          {Array.from({ length: 12 }, (_, c) =>
            [0, 1, 2].map((k) =>
              renderCell(cell(`n${1 + c * 3 + k}`), { gridColumn: String(c + 2), gridRow: String(k + 1) })
            )
          )}
        </div>
      </div>
      <div className="club-cloth-colbets">
        {[0, 1, 2].map((k) => renderCell(cell(`col${k + 1}`), { gridRow: String(k + 1) }, 'col'))}
      </div>
    </div>
  );

  return (
    <>
      {wide}
      {narrow}
    </>
  );
}
