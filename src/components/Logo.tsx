import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * FORTRESS wordmark.
 *
 * `compact` renders the shield only (used where horizontal space is tight).
 * `className` lets callers tweak spacing without forking the component.
 */
export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn('group inline-flex items-center gap-2.5', className)} aria-label="FORTRESS">
      <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-gold-sheen text-ink-950 shadow-gold transition duration-300 group-hover:brightness-110 group-hover:shadow-[0_0_28px_-6px_rgba(212,175,55,0.85)]">
        <span className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-white/30" />
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" />
          <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block font-display text-[19px] font-black tracking-[0.2em] text-white transition group-hover:text-gold-100">
            FORTRESS
          </span>
          <span className="mt-1 flex items-center gap-1.5">
            <span className="h-px w-4 bg-gradient-to-r from-transparent to-gold-500/80" />
            <span className="block text-[9.5px] font-semibold tracking-[0.34em] text-gold-500">V3.0</span>
            <span className="h-px w-4 bg-gradient-to-l from-transparent to-gold-500/80" />
          </span>
        </span>
      )}
    </Link>
  );
}
