'use client';

import { useEffect, useState } from 'react';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

/**
 * The payout line under the shell header.
 *
 * It printed the member's chips as the server saw them at page load, so after a
 * settled round it kept the pre-round number while the header moved. It now
 * takes the same announced balance the header takes, so every number on the
 * screen is the same number.
 */
export function LiveChipsLine({ chips, rtp, lang }: { chips: number; rtp: number; lang: Lang }) {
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
    <p className="border-b border-white/10 px-4 py-1.5 text-center text-[10px] text-white/40">
      {ar ? 'نقاط ترفيهية' : 'Play points'} {points(value, lang)} · {ar ? 'عائد اللاعب' : 'RTP'} {rtp}
    </p>
  );
}
