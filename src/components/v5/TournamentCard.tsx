'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

/**
 * The tournament card, to the reference's measurements (1 Jan):
 * 350x379 card, 8px radius, a 311x165 picture across the top, a "live" chip at
 * 11px, the prize at 16px, the name at 14px/500, one line at 14px, a countdown
 * of 16px-wide boxes with 11px labels, and two full-width 32px buttons at 16px
 * with an 8px radius. The countdown runs to the real end of the weekly
 * challenge, so it never counts down to a date nobody set.
 */
function endOfWeek() {
  const now = new Date();
  const d = new Date(now);
  // The weekly challenge closes Friday at 23:59 local time.
  const day = now.getDay(); // 0 Sun ... 5 Fri
  const until = (5 - day + 7) % 7;
  d.setDate(now.getDate() + until);
  d.setHours(23, 59, 0, 0);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 7);
  return d;
}

export function TournamentCard({
  art,
  title,
  line,
  prize,
  primaryHref,
  primary,
  secondaryHref,
  secondary,
  ar
}: {
  art?: string;
  title: string;
  line: string;
  prize: string;
  primaryHref: string;
  primary: string;
  secondaryHref: string;
  secondary: string;
  ar: boolean;
}) {
  const [left, setLeft] = useState<{ d: number; h: number; m: number; s: number } | null>(null);

  useEffect(() => {
    const target = endOfWeek().getTime();
    const tick = () => {
      const ms = Math.max(0, target - Date.now());
      setLeft({
        d: Math.floor(ms / 86400000),
        h: Math.floor((ms % 86400000) / 3600000),
        m: Math.floor((ms % 3600000) / 60000),
        s: Math.floor((ms % 60000) / 1000)
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const cells = left
    ? [
        { v: left.d, l: ar ? 'يوم' : 'D' },
        { v: left.h, l: ar ? 'ساعة' : 'H' },
        { v: left.m, l: ar ? 'دقيقة' : 'M' },
        { v: left.s, l: ar ? 'ثانية' : 'S' }
      ]
    : [];

  return (
    <section className="overflow-hidden rounded-lg bg-[#276aa5]">
      <div className="p-2">
        {art ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={art} alt="" className="h-[165px] w-full rounded-md object-cover" />
        ) : null}
        <div className="mt-2 flex items-center gap-2 px-1">
          <span className="rounded-sm bg-[#7eac2f] px-1.5 py-0.5 text-[11px] font-medium text-white">
            {ar ? 'نشط' : 'Live'}
          </span>
          <span className="text-[16px] text-white">{prize}</span>
        </div>
        <p className="mt-1 px-1 text-[14px] font-medium text-white">{title}</p>
        <p className="mt-0.5 px-1 text-[14px] text-[#e9eef7]/80">{line}</p>

        <div className="mt-2 flex items-center gap-2 px-1">
          <span className="text-[12px] font-bold text-white">{ar ? 'تنتهي البطولة في' : 'Ends in'}</span>
          <span className="flex items-center gap-1">
            {cells.map((c, i) => (
              <span key={i} className="flex flex-col items-center">
                <span className="flex h-6 min-w-[16px] items-center justify-center rounded-sm bg-black/25 px-1 text-[14px] font-bold text-white">
                  {String(c.v).padStart(2, '0')}
                </span>
                <span className="text-[11px] font-bold text-[#c3c8d5]">{c.l}</span>
              </span>
            ))}
          </span>
        </div>

        <div className="mt-2 space-y-1.5 px-1">
          <Link
            href={primaryHref}
            className="flex h-8 w-full items-center justify-center rounded-lg bg-[#276aa5] text-[16px] text-white ring-1 ring-white/25"
          >
            {primary}
          </Link>
          <Link
            href={secondaryHref}
            className="flex h-8 w-full items-center justify-center rounded-lg bg-[#7eac2f] text-[16px] text-white"
          >
            {secondary}
          </Link>
        </div>
      </div>
    </section>
  );
}
