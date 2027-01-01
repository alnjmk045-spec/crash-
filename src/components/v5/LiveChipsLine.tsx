'use client';

import { useEffect, useState } from 'react';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

/**
 * The play-points pill in the game's own row.
 *
 * It printed the member's chips as the server saw them at page load, so after a
 * settled round it kept the pre-round number while the header moved. It now
 * takes the same announced balance the header takes, so every number on the
 * screen is the same number.
 */
export function LiveChipsLine({ chips, lang }: { chips: number; lang: Lang }) {
  const ar = lang === 'ar';
  const [value, setValue] = useState(chips);

  useEffect(() => {
    const onChips = (e: Event) => {
      const detail = (e as CustomEvent<{ balance?: number }>).detail;
      if (typeof detail?.balance === 'number') setValue(detail.balance);
    };
    window.addEventListener('fortress:chips', onChips);
    return () => window.removeEventListener('fortress:chips', onChips);
  }, []);

  return (
    <span
      className="shrink-0 rounded-md bg-[#276aa5] px-2 py-1 text-[11px] font-black tabular-nums leading-none text-white"
      title={ar ? 'نقاط اللعب' : 'Play points'}
    >
      {points(value, lang)}
    </span>
  );
}
