'use client';

import { useEffect, useState } from 'react';
import { POINTS, PLAY, type Balances } from '@/lib/v5/balance-labels';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

/**
 * The two numbers in the pinned header, on one line.
 *
 * The server renders them once, but a round settles on the client. Without
 * this the header kept the pre-round value until a reload, so a member could
 * see 950 in the header and 1,000 in the bet bar on the same screen. The board
 * announces the settled balance and the header takes it, so the two numbers are
 * always the same number.
 *
 * The two stacked columns it used to be were wider than the bar has room for at
 * 390: the balance, the icons and the green action could not share one row, so
 * the row wrapped and the header grew a second line (seen on the game screen,
 * 1 Jan). Same numbers, one pill.
 */
export function LiveHeaderBalances({ initial, lang }: { initial: Balances; lang: Lang }) {
  const ar = lang === 'ar';
  const [chips, setChips] = useState(initial.chips);
  const [pts, setPts] = useState(initial.points);

  useEffect(() => {
    const onChips = (e: Event) => {
      const detail = (e as CustomEvent<{ balance?: number }>).detail;
      if (typeof detail?.balance === 'number') setChips(detail.balance);
    };
    const onPoints = (e: Event) => {
      const detail = (e as CustomEvent<{ balance?: number }>).detail;
      if (typeof detail?.balance === 'number') setPts(detail.balance);
    };
    window.addEventListener('fortress:chips', onChips);
    window.addEventListener('fortress:points', onPoints);
    return () => {
      window.removeEventListener('fortress:chips', onChips);
      window.removeEventListener('fortress:points', onPoints);
    };
  }, []);

  return (
    <span
      className="flex shrink-0 items-center gap-1 rounded-md bg-white/10 px-1.5 py-1 leading-none"
      title={`${ar ? POINTS.ar : POINTS.en} ${points(pts, lang)} · ${ar ? PLAY.ar : PLAY.en} ${points(chips, lang)}`}
    >
      <span className="text-[11px] font-black tabular-nums text-white">{points(pts, lang)}</span>
      <span className="text-[8px] text-white/50">{POINTS.glyph}</span>
      <span className="mx-0.5 h-2.5 w-px bg-white/25" />
      <span className="text-[10px] font-bold tabular-nums text-sky-300">{points(chips, lang)}</span>
    </span>
  );
}
