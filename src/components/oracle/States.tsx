'use client';

import Link from 'next/link';
import type { StateCopy } from '@/lib/oracle/states';

/**
 * The one way an ORACLE screen says "there is nothing here" or "this failed".
 *
 * The admin panel is Arabic, so a state renders its Arabic copy only: an English
 * paragraph in the middle of an Arabic screen reads as a defect, not a courtesy.
 * The English strings stay in the data for an English surface and render when a
 * caller asks for them with showEnglish.
 *
 * A screen never shows a blank panel, and a failed read never renders as a zero
 * (that would read as "no usage" when the truth is "no data was read").
 */
export function EmptyState({
  copy,
  onRetry,
  compact = false,
  showEnglish = false,
  testId
}: {
  copy: StateCopy;
  onRetry?: () => void;
  compact?: boolean;
  /** Render the English block too. Off by default: the panel is Arabic. */
  showEnglish?: boolean;
  testId?: string;
}) {
  return (
    <div
      data-oracle-state="empty"
      data-testid={testId}
      className={`rounded-2xl border border-dashed border-white/12 bg-white/[0.02] ${compact ? 'p-3' : 'p-5'}`}
    >
      <div className="mb-2 flex items-center justify-center">
        <span
          aria-hidden="true"
          className={`grid place-items-center rounded-full border border-gold-500/25 bg-gold-500/[0.06] text-gold-200 ${
            compact ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-sm'
          }`}
        >
          ✦
        </span>
      </div>

      <div dir="rtl" lang="ar" className="text-start">
        <h3 className={`text-center font-semibold text-white/85 ${compact ? 'text-xs' : 'text-sm'}`}>{copy.titleAr}</h3>
        <p className={`mt-1 max-w-prose leading-relaxed text-white/55 ${compact ? 'text-[11px]' : 'text-xs'}`}>{copy.bodyAr}</p>
        {copy.bulletsAr && copy.bulletsAr.length > 0 && (
          <ul className="mt-2 max-w-prose space-y-1 text-start text-[11px] leading-relaxed text-white/50">
            {copy.bulletsAr.map((b) => (
              <li key={b} className="flex gap-1.5">
                <span aria-hidden="true" className="text-gold-300/70">
                  •
                </span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        )}
        {copy.hintAr && <p className="mt-2 text-[10px] text-white/35">{copy.hintAr}</p>}
      </div>

      {showEnglish && <div dir="ltr" lang="en" className="mt-3 border-t border-white/[0.06] pt-2 text-start">
        <h4 className={`text-center font-semibold text-white/60 ${compact ? 'text-[11px]' : 'text-xs'}`}>{copy.titleEn}</h4>
        <p className={`mt-0.5 max-w-prose leading-relaxed text-white/40 ${compact ? 'text-[10px]' : 'text-[11px]'}`}>{copy.bodyEn}</p>
        {copy.bulletsEn && copy.bulletsEn.length > 0 && (
          <ul className="mt-1.5 max-w-prose space-y-0.5 text-start text-[10px] leading-relaxed text-white/35">
            {copy.bulletsEn.map((b) => (
              <li key={b} className="flex gap-1.5">
                <span aria-hidden="true" className="text-gold-300/50">
                  •
                </span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        )}
        {copy.hintEn && <p className="mt-1.5 text-[10px] text-white/25">{copy.hintEn}</p>}
      </div>

      }
      {(copy.action || onRetry) && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <button type="button" className="btn btn-ghost h-9 px-3 text-[11px]" onClick={onRetry}>
              <span className="flex flex-col items-center leading-tight">
                <span>جرّب تاني</span>
                <span className="text-[9px] opacity-70">Try again</span>
              </span>
            </button>
          )}
          {copy.action && (
            <Link className="btn btn-gold h-9 px-3 text-[11px]" href={copy.action.href}>
              <span className="flex flex-col items-center leading-tight">
                <span>{copy.action.labelAr}</span>
                <span className="text-[9px] opacity-70">{copy.action.labelEn}</span>
              </span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/** A failed read. Never renders as a zero or as an empty list. */
export function ErrorState({
  copy,
  detail,
  onRetry,
  compact = false,
  showEnglish = false,
  testId
}: {
  copy: StateCopy;
  detail?: string | null;
  onRetry?: () => void;
  compact?: boolean;
  /** Render the English block too. Off by default: the panel is Arabic. */
  showEnglish?: boolean;
  testId?: string;
}) {
  return (
    <div
      data-oracle-state="error"
      data-testid={testId}
      role="status"
      className={`rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] ${compact ? 'p-3' : 'p-4'}`}
    >
      <div className="flex items-start gap-2">
        <span aria-hidden="true" className="mt-0.5 text-amber-300">
          !
        </span>
        <div className="min-w-0 flex-1">
          <div dir="rtl" lang="ar">
            <h3 className={`font-semibold text-amber-100 ${compact ? 'text-xs' : 'text-sm'}`}>{copy.titleAr}</h3>
            <p className={`mt-0.5 leading-relaxed text-amber-200/70 ${compact ? 'text-[11px]' : 'text-xs'}`}>{copy.bodyAr}</p>
            {copy.hintAr && <p className="mt-1 text-[10px] text-amber-200/50">{copy.hintAr}</p>}
          </div>
          {showEnglish && <div dir="ltr" lang="en" className="mt-1.5">
            <h4 className={`font-semibold text-amber-100/70 ${compact ? 'text-[11px]' : 'text-xs'}`}>{copy.titleEn}</h4>
            <p className={`mt-0.5 leading-relaxed text-amber-200/50 ${compact ? 'text-[10px]' : 'text-[11px]'}`}>{copy.bodyEn}</p>
            {copy.hintEn && <p className="mt-1 text-[10px] text-amber-200/40">{copy.hintEn}</p>}
          </div>
          }
          {detail && (
            <p className="mt-2 truncate rounded-lg bg-black/20 px-2 py-1 text-[10px] text-amber-200/60" dir="auto">
              {detail}
            </p>
          )}
          {(copy.action || onRetry) && (
            <div className="mt-2 flex flex-wrap gap-2">
              {onRetry && (
                <button type="button" className="btn btn-ghost h-9 px-3 text-[11px]" onClick={onRetry}>
                  <span className="flex flex-col items-center leading-tight">
                    <span>جرّب تاني</span>
                    <span className="text-[9px] opacity-70">Try again</span>
                  </span>
                </button>
              )}
              {copy.action && (
                <Link className="btn btn-ghost h-9 px-3 text-[11px]" href={copy.action.href}>
                  <span className="flex flex-col items-center leading-tight">
                    <span>{copy.action.labelAr}</span>
                    <span className="text-[9px] opacity-70">{copy.action.labelEn}</span>
                  </span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** The member-facing banner: answering without a live model. */
export function ModelUnavailableBanner({ copy }: { copy: StateCopy }) {
  return (
    <div data-oracle-state="model-unavailable" className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3">
      <div dir="rtl" lang="ar">
        <p className="text-xs font-semibold text-amber-100">{copy.titleAr}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-amber-200/70">{copy.bodyAr}</p>
        {copy.hintAr && <p className="mt-1 text-[10px] text-amber-200/45">{copy.hintAr}</p>}
      </div>
      <div dir="ltr" lang="en" className="mt-1.5 border-t border-amber-500/15 pt-1.5">
        <p className="text-[11px] font-semibold text-amber-100/70">{copy.titleEn}</p>
        <p className="mt-0.5 text-[10px] leading-relaxed text-amber-200/50">{copy.bodyEn}</p>
      </div>
    </div>
  );
}
