import { POINTS, PLAY, type Balances } from '@/lib/v5/balance-labels';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

/** The two numbers a member has, each named, side by side. */
export function BalancePair({ balances, lang }: { balances: Balances; lang: Lang }) {
  const ar = lang === 'ar';
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="rounded-md bg-white p-2.5 text-[#12305e]">
        <p className="text-[10px] font-bold text-[#5b6b80]">{ar ? POINTS.ar : POINTS.en}</p>
        <p className="mt-0.5 text-[18px] font-black tabular-nums text-[#12305e]">
          {points(balances.points, lang)} <span className="text-[13px] text-[#7eac2f]">{POINTS.glyph}</span>
        </p>
      </div>
      <div className="rounded-md bg-white p-2.5 text-[#12305e]">
        <p className="text-[10px] text-white/45">{ar ? PLAY.ar : PLAY.en}</p>
        <p className="mt-0.5 text-[18px] font-black tabular-nums text-[#12305e]">{points(balances.chips, lang)}</p>
      </div>
    </div>
  );
}
