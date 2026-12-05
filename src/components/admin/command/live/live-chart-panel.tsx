import type { SeriesBlock } from '@/lib/command/types';
import { Bars } from '../ui';

/**
 * Presentation wrapper around the existing chart renderer.
 * It receives the existing series payload and does not fetch or derive data.
 */
export function LiveChartPanel({ series }: { series: SeriesBlock }) {
  return (
    <section className="min-w-0 rounded-2xl border border-white/[0.07] bg-[#0b0b0d]/75 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]">
      <Bars series={series} />
    </section>
  );
}
