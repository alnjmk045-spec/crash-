import type { TableBlock } from '@/lib/command/types';
import { Table } from '../ui';
import { LiveMobileCards } from './live-mobile-cards';

export function LiveActivityPanel({ table }: { table: TableBlock }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-gold-500/[0.12] bg-[#0b0b0d]/70">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-gold-300/60">LIVE FEED</p>
          <h3 className="mt-0.5 truncate text-sm font-bold text-white/90">{table.title}</h3>
        </div>
        <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[9px] text-white/45">
          {table.rows.length} سجل معروض
        </span>
      </div>
      <div className="hidden sm:block">
        <Table table={table} />
      </div>
      <div className="p-2.5 sm:hidden">
        <LiveMobileCards table={table} />
      </div>
      {table.note && <p className="border-t border-white/[0.05] px-3.5 py-2 text-[10px] leading-relaxed text-white/35">{table.note}</p>}
    </section>
  );
}
