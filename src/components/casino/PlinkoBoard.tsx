'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sfx';

export type PlinkoDrop = { key: number; bucket: number };

const W = 360;
const TOP = 24;

/**
 * Plinko board: pegs in a triangle, a ball that falls from peg to peg on
 * parabolic hops. The server has already chosen the bucket, so the path is a
 * random left/right sequence with exactly that many right bounces.
 */
export default function PlinkoBoard({ rows, multipliers, drop, onLand, lang = 'ar' }: { rows: number; multipliers: number[]; drop: PlinkoDrop | null; onLand?: (bucket: number) => void; lang?: 'ar' | 'en' }) {
  const gap = (W - 30) / rows;
  const rowH = Math.min(22, 250 / rows + 6);
  const H = TOP + rows * rowH + 46;
  const [ball, setBall] = useState<{ x: number; y: number } | null>(null);
  const [landed, setLanded] = useState<number | null>(null);
  const raf = useRef(0);

  useEffect(() => {
    cancelAnimationFrame(raf.current);
    if (!drop) {
      setBall(null);
      setLanded(null);
      return;
    }
    setLanded(null);
    // Build a path with exactly `bucket` right-hops among `rows` hops.
    const seq: number[] = Array.from({ length: rows }, (_, i) => (i < drop.bucket ? 1 : 0));
    for (let i = seq.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [seq[i], seq[j]] = [seq[j], seq[i]];
    }
    const hopMs = Math.max(150, 330 - rows * 8);
    const total = rows * hopMs;
    const t0 = performance.now();
    let lastHop = -1;
    let rights = 0;
    const pos = (hop: number, r: number) => ({ x: W / 2 + (r - hop / 2) * gap, y: TOP + hop * rowH });

    const frame = (now: number) => {
      const t = Math.min(total, now - t0);
      const hop = Math.min(rows - 1, Math.floor(t / hopMs));
      const f = (t - hop * hopMs) / hopMs;
      if (hop !== lastHop) {
        if (lastHop >= 0) rights += seq[lastHop];
        lastHop = hop;
        sfx.tick(0.9 + (hop % 4) * 0.12);
      }
      const from = pos(hop, rights);
      const dir = seq[hop] ? 1 : -1;
      const x = from.x + dir * (gap / 2) * f;
      // Parabolic hop: rises a little off the peg, then falls to the next row.
      const y = from.y + rowH * f * f - Math.sin(f * Math.PI) * rowH * 0.45;
      setBall({ x, y });
      if (t < total) {
        raf.current = requestAnimationFrame(frame);
      } else {
        setBall({ x: W / 2 + (drop.bucket - rows / 2) * gap, y: TOP + rows * rowH + 10 });
        setLanded(drop.bucket);
        sfx.settle();
        onLand?.(drop.bucket);
      }
    };
    raf.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drop?.key, rows]);

  return (
    <div className="plinko-board-v6 rounded-3xl border border-violet-400/20 bg-gradient-to-b from-[#150c2e] to-black p-3">
      {/* The board scales down to the height it is given, never past it: the
          buckets are the point, and they were ending up under the stake bar. */}
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto w-full" style={{ maxHeight: 'min(42vh, 340px)' }}>
        {Array.from({ length: rows }, (_, row) =>
          Array.from({ length: row + 1 }, (_, i) => (
            <circle key={`${row}-${i}`} cx={W / 2 + (i - row / 2) * gap} cy={TOP + (row + 1) * rowH - rowH * 0.15} r={2.6} fill="#c4b5fd" opacity={0.85} />
          ))
        )}
        {multipliers.map((m, i) => {
          const cx = W / 2 + (i - rows / 2) * gap;
          const hot = m >= 5;
          return (
            <g key={i}>
              <rect
                x={cx - gap / 2 + 1}
                y={TOP + rows * rowH + 18}
                width={gap - 2}
                height={20}
                rx={4}
                fill={landed === i ? '#f5c542' : hot ? '#7c1d3a' : '#241a45'}
                stroke={landed === i ? '#fff' : 'transparent'}
              />
              <text x={cx} y={TOP + rows * rowH + 32} fontSize={rows > 12 ? 7 : 9} fontWeight={800} textAnchor="middle" fill={landed === i ? '#111' : '#e9e3ff'}>
                {m}×
              </text>
            </g>
          );
        })}
        {ball && (
          <g>
            <circle cx={ball.x} cy={ball.y + 3} r={5} fill="#000" opacity={0.35} />
            <circle cx={ball.x} cy={ball.y} r={5.5} fill="#fbbf24" stroke="#fff7d6" strokeWidth={1} />
          </g>
        )}
      </svg>
      <p className={cn('text-center text-[10px] text-white/35')}>{rows} {lang === 'ar' ? 'صف' : 'rows'}</p>
    </div>
  );
}
