'use client';

import { useEffect, useState } from 'react';
import { POINTS, PLAY, type Balances } from '@/lib/v5/balance-labels';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

/**
 * The two numbers in the pinned header.
 *
 * The server renders them once, but a round settles on the client. Without
 * this the header kept the pre-round value until a reload, so a member could
 * see 950 in the header and 1,000 in the bet bar on the same screen. The board
 * announces the settled balance and the header takes it, so the two numbers are
 * always the same number.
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
    <div className="flex items-center gap-3 text-end">
      <div>
        <p className="text-[9px] leading-none text-white/40">{ar ? POINTS.ar : POINTS.en}</p>
        <p className="mt-1 text-sm font-black leading-none tabular-nums text-gold-300">
          {points(pts, lang)} <span className="text-[10px]">{POINTS.glyph}</span>
        </p>
      </div>
      <div className="border-s border-white/10 ps-3">
        <p className="text-[9px] leading-none text-white/40">{ar ? PLAY.ar : PLAY.en}</p>
        <p className="mt-1 text-sm font-black leading-none tabular-nums text-sky-300">{points(chips, lang)}</p>
      </div>
    </div>
  );
}
