'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sfx';

export type FxCard = { r: number; s: number };

const SUITS = ['♠', '♥', '♦', '♣'];
const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[50, 20], [50, 80]],
  3: [[50, 20], [50, 50], [50, 80]],
  4: [[30, 22], [70, 22], [30, 78], [70, 78]],
  5: [[30, 22], [70, 22], [50, 50], [30, 78], [70, 78]],
  6: [[30, 22], [70, 22], [30, 50], [70, 50], [30, 78], [70, 78]],
  7: [[30, 22], [70, 22], [50, 36], [30, 50], [70, 50], [30, 78], [70, 78]],
  8: [[30, 22], [70, 22], [50, 36], [30, 50], [70, 50], [50, 64], [30, 78], [70, 78]],
  9: [[30, 20], [70, 20], [30, 40], [70, 40], [50, 50], [30, 60], [70, 60], [30, 80], [70, 80]],
  10: [[30, 18], [70, 18], [50, 30], [30, 40], [70, 40], [30, 60], [70, 60], [50, 70], [30, 82], [70, 82]]
};

function rankLabel(r: number) {
  return r === 1 ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r);
}

/**
 * A playing card with real-card layout (corner indices, pip patterns, court
 * letters), a patterned back, a deal-in animation and a 3D flip when it turns over.
 */
export default function PlayingCardFx({ card, faceDown = false, index = 0, sound = true }: { card?: FxCard; faceDown?: boolean; index?: number; sound?: boolean }) {
  const [shown, setShown] = useState(false);
  const empty = !card;

  useEffect(() => {
    const t = setTimeout(() => {
      setShown(true);
      if (sound && card) sfx.deal();
    }, index * 160);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sound when a hidden card turns over.
  useEffect(() => {
    if (shown && !faceDown && card && sound) sfx.flip();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faceDown]);

  const red = card ? card.s === 1 || card.s === 2 : false;
  const suit = card ? SUITS[card.s] ?? '♠' : '';
  const label = card ? rankLabel(card.r) : '';
  const pips = card && card.r <= 10 ? PIPS[card.r] : null;
  const color = red ? '#c0152b' : '#12131a';

  return (
    <div
      className={cn('card-fx relative h-28 w-20 select-none sm:h-32 sm:w-[92px]', shown ? 'card-fx-in' : 'card-fx-out')}
      style={{ perspective: 600 }}
    >
      <div className={cn('card-fx-inner absolute inset-0', (faceDown || empty) && 'card-fx-down')}>
        {/* face */}
        <div className="card-fx-face absolute inset-0 rounded-xl border border-black/20 bg-gradient-to-br from-white to-stone-200 shadow-[0_6px_14px_rgba(0,0,0,0.5)]" style={{ color }}>
          {card && (
            <>
              <div className="absolute left-1.5 top-1 flex flex-col items-center text-[13px] font-black leading-[1]">
                <span>{label}</span>
                <span className="-mt-px text-[12px]">{suit}</span>
              </div>
              <div className="absolute bottom-1 right-1.5 flex rotate-180 flex-col items-center text-[13px] font-black leading-[1]">
                <span>{label}</span>
                <span className="-mt-px text-[12px]">{suit}</span>
              </div>
              <div className="absolute inset-x-[18%] inset-y-[14%]">
                {pips ? (
                  pips.map(([x, y], i) => (
                    <span
                      key={i}
                      className="absolute text-[17px] leading-none sm:text-[19px]"
                      style={{ left: `${x}%`, top: `${y}%`, transform: `translate(-50%,-50%) ${y > 55 ? 'rotate(180deg)' : ''}` }}
                    >
                      {suit}
                    </span>
                  ))
                ) : (
                  <div className="grid h-full w-full place-items-center rounded-md border-2 border-dashed" style={{ borderColor: color + '66' }}>
                    <div className="text-center leading-none">
                      <div className="font-serif text-3xl font-black">{label}</div>
                      <div className="mt-0.5 text-2xl">{suit}</div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        {/* back */}
        <div
          className="card-fx-back absolute inset-0 rounded-xl border border-white/30 shadow-[0_6px_14px_rgba(0,0,0,0.5)]"
          style={{
            backgroundColor: '#1d2a6b',
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(255,255,255,0.10) 0 4px, transparent 4px 8px), repeating-linear-gradient(-45deg, rgba(212,175,55,0.18) 0 4px, transparent 4px 8px)'
          }}
        >
          <div className="absolute inset-1.5 rounded-lg border border-gold-300/60" />
          <div className="absolute inset-0 grid place-items-center text-xl text-gold-300/80">✦</div>
        </div>
      </div>
    </div>
  );
}
