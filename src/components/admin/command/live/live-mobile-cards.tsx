import type { TableBlock } from '@/lib/command/types';

export function LiveMobileCards({ table }: { table: TableBlock }) {
  if (table.rows.length === 0) {
    return (
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-8 text-center text-xs text-white/40">
        {table.empty ?? 'مفيش بيانات متاحة.'}
      </div>
    );
  }

  return (
    <div className="space-y-2 sm:hidden">
      {table.rows.map((row, index) => (
        <article key={index} className="rounded-2xl border border-white/[0.07] bg-gradient-to-br from-white/[0.045] to-white/[0.015] p-3.5">
          <div className="space-y-2">
            {table.columns.map((column, columnIndex) => {
              const value = row[column.key];
              return (
                <div key={column.key} className={`flex min-w-0 items-start justify-between gap-3 ${columnIndex === 0 ? 'border-b border-white/[0.06] pb-2' : ''}`}>
                  <span className="shrink-0 text-[10px] font-medium text-gold-200/65">{column.label}</span>
                  <span className="min-w-0 break-words text-end text-[11px] text-white/80" dir={column.align === 'end' ? 'ltr' : 'auto'}>
                    {value === null || value === undefined || value === '' ? '—' : String(value)}
                  </span>
                </div>
              );
            })}
          </div>
        </article>
      ))}
    </div>
  );
}
