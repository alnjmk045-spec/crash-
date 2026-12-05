import type { ScreenPayload } from '@/lib/command/types';
import { LiveActivityPanel } from './live-activity-panel';
import { LiveChartPanel } from './live-chart-panel';
import { LiveMetricCard } from './live-metric-card';
import { LiveStatusIndicator, type LiveConnectionStatus } from './live-status-indicator';
import { LiveEmptyState } from './live-states';

export function LiveOverview({
  payload,
  connection,
  title = 'مركز المراقبة الحية',
  description = 'متابعة مؤشرات المنصة من البيانات الحالية'
}: {
  payload: ScreenPayload;
  connection?: LiveConnectionStatus;
  title?: string;
  description?: string;
}) {
  const hasContent = payload.kpis.length > 0 || payload.series.length > 0 || payload.tables.length > 0;

  return (
    <div className="space-y-4" dir="rtl">
      <header className="relative overflow-hidden rounded-3xl border border-gold-500/20 bg-[radial-gradient(ellipse_at_top_right,rgba(212,175,55,0.12),transparent_55%),linear-gradient(145deg,rgba(24,24,27,0.96),rgba(7,7,8,0.98))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-5">
        <div className="absolute -left-12 -top-16 h-40 w-40 rounded-full border border-gold-300/[0.07]" aria-hidden="true" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-gold-200/60">FORTRESS / COMMAND CENTER</p>
            <h2 className="mt-1 font-display text-xl font-black text-white sm:text-2xl">{title}</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-white/45">{description}</p>
          </div>
          {connection && <LiveStatusIndicator status={connection} />}
        </div>
        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
          <span className="text-[9px] font-semibold tracking-[0.18em] text-white/35">LIVE MONITORING</span>
          <span className="text-[10px] text-white/35" dir="ltr">
            آخر تجميع: <time dateTime={payload.generatedAt}>{payload.generatedAt}</time>
          </span>
        </div>
      </header>

      {!hasContent ? (
        <LiveEmptyState />
      ) : (
        <>
          {payload.kpis.length > 0 && (
            <section aria-label="المؤشرات الرئيسية">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-white/75">المؤشرات الرئيسية</h3>
                <span className="text-[9px] tracking-wide text-gold-200/45">KEY METRICS</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                {payload.kpis.map((metric, index) => <LiveMetricCard key={`${metric.label}:${index}`} metric={metric} />)}
              </div>
            </section>
          )}

          {payload.series.length > 0 && (
            <section aria-label="المخططات الزمنية">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-white/75">المخططات الزمنية</h3>
                <span className="text-[9px] tracking-wide text-gold-200/45">LIVE ANALYTICS</span>
              </div>
              <div className="grid min-w-0 gap-3 lg:grid-cols-2">
                {payload.series.map((series, index) => <LiveChartPanel key={`${series.title}:${index}`} series={series} />)}
              </div>
            </section>
          )}

          {payload.tables.map((table, index) => (
            <LiveActivityPanel key={`${table.title}:${index}`} table={table} />
          ))}

          {payload.unavailable.length > 0 && (
            <section className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.045] p-3.5">
              <h3 className="text-xs font-bold text-amber-100">بيانات غير متاحة</h3>
              <ul className="mt-2 space-y-1.5">
                {payload.unavailable.map((item) => (
                  <li key={item.what} className="text-[11px] leading-relaxed text-amber-100/65">
                    <span className="font-semibold text-amber-100">{item.what}:</span> {item.why}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {payload.notes.length > 0 && (
            <ul className="space-y-1 px-1">
              {payload.notes.map((note, index) => <li key={index} className="text-[10px] leading-relaxed text-white/35">{note}</li>)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
