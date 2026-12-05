import type { Metric } from '@/lib/command/types';

const TONE_STYLES: Record<NonNullable<Metric['tone']>, { value: string; accent: string }> = {
  gold: { value: 'text-gold-200', accent: 'via-gold-300/70' },
  jade: { value: 'text-emerald-200', accent: 'via-emerald-300/60' },
  ruby: { value: 'text-red-200', accent: 'via-red-300/60' },
  amber: { value: 'text-amber-100', accent: 'via-amber-300/60' },
  muted: { value: 'text-white/75', accent: 'via-white/25' }
};

export function LiveMetricCard({ metric }: { metric: Metric }) {
  const tone = TONE_STYLES[metric.tone ?? 'gold'];

  return (
    <article className="relative min-w-0 overflow-hidden rounded-2xl border border-gold-500/[0.14] bg-gradient-to-br from-white/[0.055] to-white/[0.015] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-4">
      <span className={`absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent ${tone.accent} to-transparent`} aria-hidden="true" />
      <p className="truncate text-[10px] font-semibold tracking-wide text-white/45 sm:text-[11px]">{metric.label}</p>
      <p className={`mt-2 break-words font-display text-xl font-black leading-tight tabular-nums sm:text-2xl ${tone.value}`} dir="auto">
        {metric.value}
      </p>
      {metric.hint && <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-white/35">{metric.hint}</p>}
    </article>
  );
}
