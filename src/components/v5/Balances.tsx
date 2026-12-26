import { POINTS, PLAY, type Balances } from '@/lib/v5/balance';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

/** The two numbers a member has, each named, side by side. */
export function BalancePair({ balances, lang }: { balances: Balances; lang: Lang }) {
  const ar = lang === 'ar';
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-2xl border border-gold-500/25 bg-gradient-to-b from-gold-500/10 to-transparent p-3">
        <p className="text-[10px] text-white/45">{ar ? POINTS.ar : POINTS.en}</p>
        <p className="mt-1 text-xl font-black tabular-nums text-gold-300">
          {points(balances.points, lang)} <span className="text-sm">{POINTS.glyph}</span>
        </p>
      </div>
      <div className="rounded-2xl border border-sky-400/25 bg-gradient-to-b from-sky-400/10 to-transparent p-3">
        <p className="text-[10px] text-white/45">{ar ? PLAY.ar : PLAY.en}</p>
        <p className="mt-1 text-xl font-black tabular-nums text-sky-300">
          {points(balances.chips, lang)} <span className="text-sm">{PLAY.glyph}</span>
        </p>
      </div>
    </div>
  );
}
