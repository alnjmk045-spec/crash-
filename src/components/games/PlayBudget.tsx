'use client';

import { useEffect, useState } from 'react';
import { Ratio } from '@/components/Ratio';
import { api } from '@/lib/client';
import type { Lang } from '@/lib/i18n';

type Payload = {
  limits: { dailyMinutes: number; breakAfterMinutes: number };
  window: {
    playedMinutes: number;
    limitMinutes: number;
    remainingMinutes: number;
    budgetSpent: boolean;
    breakDue: boolean;
    sessions: number;
  };
};

/**
 * "How long have I been playing" — the honest number, from real sessions.
 * It never blocks a game: it shows the daily budget and, once the player has
 * been at it for a while, offers a five-minute break.
 */
export function PlayBudget({ lang = 'ar' }: { lang?: Lang }) {
  const [data, setData] = useState<Payload | null>(null);
  const [failed, setFailed] = useState(false);
  const [breakLeft, setBreakLeft] = useState(0);

  useEffect(() => {
    api<Payload>('/api/games/limits')
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (breakLeft <= 0) return;
    const id = window.setInterval(() => setBreakLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [breakLeft]);

  // A signed-out visitor has no sessions to count, so the card stays out of the
  // way instead of showing a zero that means nothing.
  if (failed || !data) return null;

  const w = data.window;
  const pct = Math.min(100, Math.round((w.playedMinutes / Math.max(1, w.limitMinutes)) * 100));
  const ar = lang === 'ar';

  return (
    <div className="panel px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-white/45">
          {ar ? 'وقت اللعب النهاردة' : 'Play time today'}
        </span>
        <span className="tabular-nums text-[11px] text-white/60">
          <Ratio a={w.playedMinutes} b={w.limitMinutes} /> {ar ? 'دقيقة' : 'min'}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className={w.budgetSpent ? 'h-full bg-ruby-500/80' : 'h-full bg-gold-sheen'}
          style={{ width: `${pct}%` }}
        />
      </div>

      {breakLeft > 0 ? (
        <p className="mt-2 text-[11px] text-gold-300">
          {ar ? `استراحة جارية… باقي ${breakLeft} ثانية` : `Break running… ${breakLeft}s left`}
        </p>
      ) : w.breakDue ? (
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-[11px] leading-relaxed text-white/50">
            {ar
              ? `لعبت ${w.playedMinutes} دقيقة متواصلة. خد 5 دقايق وارجع.`
              : `You have played ${w.playedMinutes} minutes straight. Take 5 and come back.`}
          </p>
          <button
            type="button"
            onClick={() => setBreakLeft(300)}
            className="btn btn-ghost h-7 shrink-0 px-2 text-[11px]"
          >
            {ar ? 'استراحة' : 'Break'}
          </button>
        </div>
      ) : (
        <p className="mt-2 text-[10px] leading-relaxed text-white/30">
          {ar
            ? `تذكير بس، مش قفل — ${w.remainingMinutes} دقيقة فاضلة في ميزانية النهاردة.`
            : `Just a reminder, not a lock — ${w.remainingMinutes} minutes left in today's budget.`}
        </p>
      )}
    </div>
  );
}
