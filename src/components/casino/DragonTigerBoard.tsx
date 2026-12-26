'use client';

import { useState } from 'react';
import PlayingCardFx from './PlayingCardFx';
import { cn } from '@/lib/utils';
import { points } from '@/lib/format/money';

type PlayRes = {
  betId: string;
  bet: number;
  payout: number;
  multiplier: number;
  balance: number;
  outcome: Record<string, unknown>;
  detailAr: string;
  detailEn: string;
};

type Bet = 'dragon' | 'tiger' | 'tie';

/** The cards travel first, the verdict follows. */
const HOLD_MS = 1300;

/**
 * Dragon Tiger: one card each, high card wins, equal ranks tie.
 * Its own file so a parent render cannot wipe the chosen side.
 */
export function DragonTigerBoard({
  busy,
  last,
  play,
  lang
}: {
  busy: boolean;
  last: PlayRes | null;
  play: (params: Record<string, unknown>, holdMs?: number) => Promise<PlayRes | null>;
  lang: 'ar' | 'en';
}) {
  const ar = lang === 'ar';
  const [bet, setBet] = useState<Bet>('dragon');
  const [dealt, setDealt] = useState(false);

  const outcome = (last?.outcome ?? {}) as {
    dragon?: number;
    tiger?: number;
    dragonLabel?: string;
    tigerLabel?: string;
    winner?: Bet;
  };

  async function deal() {
    setDealt(false);
    const r = await play({ bet }, HOLD_MS);
    if (r) setDealt(true);
  }

  const side = (label: string, card: number | undefined, suit: number) => (
    <div className="flex-1 rounded-2xl border border-white/10 bg-black/30 p-3 text-center">
      <p className="mb-2 text-[11px] uppercase tracking-widest text-white/45">{label}</p>
      <div className="flex justify-center">
        {dealt && card ? (
          <PlayingCardFx card={{ r: card, s: suit }} index={suit} />
        ) : (
          <PlayingCardFx faceDown index={suit} />
        )}
      </div>
    </div>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {(['dragon', 'tiger', 'tie'] as const).map((b) => (
          <button
            key={b}
            type="button"
            disabled={busy}
            onClick={() => setBet(b)}
            className={cn('bet-chip flex-1', bet === b && 'ring-1 ring-gold-300')}
          >
            {b === 'dragon' ? (ar ? 'التنين ×2' : 'Dragon ×2') : b === 'tiger' ? (ar ? 'النمر ×2' : 'Tiger ×2') : ar ? 'تعادل ×12' : 'Tie ×12'}
          </button>
        ))}
      </div>

      <div className="flex gap-3">
        {side(ar ? 'التنين' : 'Dragon', outcome.dragon, 0)}
        {side(ar ? 'النمر' : 'Tiger', outcome.tiger, 1)}
      </div>

      {dealt && last && (
        <p
          className={cn(
            'mt-3 rounded-xl border px-3 py-2 text-center text-sm font-bold',
            last.payout > last.bet
              ? 'border-jade-400/40 bg-jade-500/10 text-jade-300'
              : 'border-ruby-500/40 bg-ruby-500/10 text-ruby-300'
          )}
        >
          {ar ? last.detailAr : last.detailEn}
          <span className="ms-2 text-xs font-normal opacity-80">
            ({last.payout > 0 ? `+${points(last.payout - last.bet, lang)}` : `-${points(last.bet, lang)}`} ◈)
          </span>
        </p>
      )}

      <button onClick={deal} disabled={busy} className="btn-gold mt-3 w-full">
        {busy ? (ar ? 'بيوزّع…' : 'Dealing…') : ar ? 'وزّع الورقتين' : 'Deal the cards'}
      </button>

      <p className="mt-3 pb-1 text-[10px] leading-relaxed text-white/35">
        {ar
          ? 'ورقة واحدة لكل جانب. الأعلى يفوز. التعادل يدفع 12×. الشرائح ترفيهية بلا قيمة نقدية.'
          : 'One card each. High card wins. A tie pays 12x. Entertainment chips, no cash value.'}
      </p>
    </div>
  );
}
