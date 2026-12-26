'use client';

import { useEffect, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';
import PlayingCardFx from './PlayingCardFx';
import { points } from '@/lib/format/money';
import { markPlayed } from '@/lib/play-signal';
import { sfx } from '@/lib/sfx';

export type BjCard = { r: number; s: number };

type BjState = {
  betId: string;
  bet: number;
  balance: number;
  state: { player: BjCard[]; dealer: BjCard[]; bet: number; doubled: boolean; done: boolean } | null;
  done: boolean;
  payout: number;
  multiplier: number;
  detailAr: string;
  detailEn: string;
};

type Row = { id: string; label: string; win: boolean; amount: number };

function handTotal(cards: BjCard[]) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.r === 1) {
      aces++;
      total += 11;
    } else total += Math.min(10, c.r);
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

/** The verdict lands after the last card, never on top of it. */
const SETTLE_HOLD_MS = 900;

/**
 * Blackjack board. Its own file so a parent render does not rebuild the hand:
 * a round in progress is state the player owns.
 */
export function BlackjackBoard({
  bet,
  busy,
  setBusy,
  onBalance,
  balance,
  onError,
  lang
}: {
  bet: number;
  busy: boolean;
  setBusy: (v: boolean) => void;
  onBalance: (v: number) => void;
  balance: number;
  onError: (v: string) => void;
  lang: 'ar' | 'en';
}) {
  const ar = lang === 'ar';
  const [round, setRound] = useState<BjState | null>(null);
  const [detail, setDetail] = useState('');
  const [history, setHistory] = useState<Row[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  async function call(action: 'deal' | 'hit' | 'stand' | 'double') {
    setBusy(true);
    onError('');
    try {
      const r = await api<BjState>('/api/casino/blackjack', {
        method: 'POST',
        json: action === 'deal' ? { action, bet } : { action, betId: round?.betId }
      });
      setRound(r);
      onBalance(r.balance);
      markPlayed();
      if (timer.current) clearTimeout(timer.current);
      if (r.done) {
        // Cards first: the verdict appears once the deal animation has landed.
        setDetail('');
        timer.current = setTimeout(() => {
          setDetail(r.detailAr);
          if (r.payout > r.bet) sfx.win(2);
          else if (r.payout < r.bet) sfx.lose();
          setHistory((h) =>
            [
              {
                id: r.betId,
                label: `${handTotal(r.state?.player ?? [])}`,
                win: r.payout > r.bet,
                amount: r.payout - r.bet
              },
              ...h
            ].slice(0, 8)
          );
        }, SETTLE_HOLD_MS);
      } else {
        setDetail(r.detailAr);
      }
    } catch (e) {
      onError(e instanceof ApiClientError ? e.message : ar ? 'تعذّر تنفيذ الحركة' : 'The move did not go through');
    } finally {
      setBusy(false);
    }
  }

  const player = round?.state?.player ?? [];
  const dealer = round?.state?.dealer ?? [];
  const done = round?.done ?? false;

  return (
    <div>
      {history.length > 0 && (
        <div
          aria-label={ar ? 'آخر الجولات' : 'Last rounds'}
          className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {history.map((h) => (
            <span
              key={h.id}
              title={`${h.label} · ${h.amount > 0 ? '+' : ''}${points(h.amount, lang)}`}
              className={cn(
                'shrink-0 rounded-full border px-2 py-1 text-[10px] font-black tabular-nums',
                h.win
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-red-500/40 bg-red-500/15 text-red-300'
              )}
            >
              {h.label} · {h.amount > 0 ? '+' : ''}
              {points(h.amount, lang)}
            </span>
          ))}
        </div>
      )}

      <div className="casino-table">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-emerald-200/70">
          <span>{ar ? 'الموزّع' : 'Dealer'}</span>
          <span className="tabular-nums">{dealer.length ? handTotal(dealer) : '—'}</span>
        </div>
        <div className="mt-2 flex gap-2">
          {dealer.map((c, i) => (
            <PlayingCardFx key={i} card={c} faceDown={!done && i === 1} index={i < 2 ? i * 2 : 0} />
          ))}
          {dealer.length === 0 && <PlayingCardFx faceDown index={0} />}
        </div>

        <div className="my-3 h-px bg-white/10" />

        <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-emerald-200/70">
          <span>{ar ? 'أنت' : 'You'}</span>
          <span className="tabular-nums">{player.length ? handTotal(player) : '—'}</span>
        </div>
        <div className="mt-2 flex gap-2">
          {player.map((c, i) => (
            <PlayingCardFx key={i} card={c} index={i < 2 ? i * 2 + 1 : 0} />
          ))}
          {player.length === 0 && <PlayingCardFx faceDown index={1} />}
        </div>
      </div>

      {detail && (
        <p
          className={cn(
            'mt-3 rounded-xl border px-3 py-2 text-center text-sm font-bold',
            done && (round?.payout ?? 0) > (round?.bet ?? 0)
              ? 'border-jade-400/40 bg-jade-500/10 text-jade-300'
              : done
                ? 'border-ruby-500/40 bg-ruby-500/10 text-ruby-300'
                : 'border-white/15 bg-white/5 text-white/70'
          )}
        >
          {detail}
        </p>
      )}

      {!round || done ? (
        <button onClick={() => call('deal')} disabled={busy || balance < bet} className="btn-gold mt-3 w-full">
          {busy ? (ar ? 'بيوزّع…' : 'Dealing…') : `${ar ? 'وزّع' : 'Deal'} — ${points(bet, lang)} ◈`}
        </button>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button onClick={() => call('hit')} disabled={busy} className="btn-gold">
            {ar ? 'اضرب' : 'Hit'}
          </button>
          <button onClick={() => call('stand')} disabled={busy} className="btn-ghost">
            {ar ? 'قف' : 'Stand'}
          </button>
          <button
            onClick={() => call('double')}
            disabled={busy || player.length !== 2 || balance < (round?.state?.bet ?? bet)}
            className="btn-ghost"
          >
            {ar ? 'ضاعف' : 'Double'}
          </button>
        </div>
      )}

      <p className="mt-3 pb-1 text-[10px] leading-relaxed text-white/35">
        {ar
          ? 'بلاك جاك 3:2 · الموزّع يقف على 17 · المضاعفة في أول دورين فقط · 6 مجموعات بطاقات'
          : 'Blackjack pays 3:2 · dealer stands on 17 · double on the first two cards only · six decks'}
      </p>
    </div>
  );
}
