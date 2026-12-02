'use client';

import { useId } from 'react';

export type Point = { day: string; value: number };

/** Tiny inline trend line for KPI cards. */
export function Sparkline({ data, className = '' }: { data: Point[]; className?: string }) {
  const id = useId();
  if (data.length < 2) return null;
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100;
  const h = 28;
  const pts = data.map((d, i) => [(i / (data.length - 1)) * w, h - 2 - (d.value / max) * (h - 6)] as const);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={`h-7 w-full ${className}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#e6b53a" stopOpacity=".35" />
          <stop offset="1" stopColor="#e6b53a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w} ${h} L0 ${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke="#e6b53a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Bar chart with day labels. Values are real counts; the axis shows the max. */
export function BarChart({ data, title, tone = 'gold' }: { data: Point[]; title: string; tone?: 'gold' | 'jade' | 'sapphire' }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  const color = tone === 'jade' ? 'bg-jade-400' : tone === 'sapphire' ? 'bg-sapphire-400' : 'bg-gold-400';
  return (
    <div className="panel p-4" role="img" aria-label={`${title}: ${total} خلال ${data.length} يوم`}>
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <span className="text-[11px] text-white/40">{total.toLocaleString('en-US')} · آخر {data.length} يوم</span>
      </div>
      <div className="flex h-28 items-end gap-1" dir="ltr">
        {data.map((d) => (
          <div key={d.day} className="group relative flex h-full flex-1 items-end" title={`${d.day}: ${d.value}`}>
            <div className={`w-full rounded-t ${color} opacity-80 transition group-hover:opacity-100`} style={{ height: `${Math.max(d.value ? 6 : 2, (d.value / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[9px] text-white/30" dir="ltr">
        <span>{data[0]?.day.slice(5)}</span>
        <span>أعلى يوم: {max.toLocaleString('en-US')}</span>
        <span>{data[data.length - 1]?.day.slice(5)}</span>
      </div>
    </div>
  );
}
