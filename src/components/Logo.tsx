import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * FORTRESS wordmark.
 *
 * Uses the real gold shield app icon (`/fortress-icon.png`) so the brand mark
 * is identical in the header, the splash screen, the PWA and the APK.
 *
 * `compact` renders the shield only (used where horizontal space is tight).
 * `className` lets callers tweak spacing without forking the component.
 */
export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn('group inline-flex items-center gap-2.5', className)} aria-label="FORTRESS">
      <span className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-ink-950 shadow-gold ring-1 ring-inset ring-gold-500/40 transition duration-300 group-hover:shadow-[0_0_28px_-6px_rgba(212,175,55,0.9)] group-hover:ring-gold-400/70">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon-192.png"
          alt="FORTRESS"
          width={40}
          height={40}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block font-display text-[19px] font-black tracking-[0.2em] text-white transition group-hover:text-gold-100">
            FORTRESS
          </span>
          <span className="mt-1 flex items-center gap-1.5">
            <span className="h-px w-4 bg-gradient-to-r from-transparent to-gold-500/80" />
            <span className="block text-[9.5px] font-semibold tracking-[0.34em] text-gold-500">V4.0</span>
            <span className="h-px w-4 bg-gradient-to-l from-transparent to-gold-500/80" />
          </span>
        </span>
      )}
    </Link>
  );
}
