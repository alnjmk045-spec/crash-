import type { ReactNode } from 'react';

/**
 * Section hero used at the top of main pages: crest, gold title, spotlight and
 * a drifting shine. Presentation only.
 */
export function PageHero({
  kicker,
  title,
  sub,
  icon,
  children,
  compact = false
}: {
  kicker?: string;
  title: ReactNode;
  sub?: ReactNode;
  icon?: string;
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <header className={`fx-page-hero fx-rise ${compact ? 'fx-page-hero-compact' : ''}`}>
      <div className="fx-page-hero-crest" aria-hidden="true" />
      <div className="relative z-10 min-w-0">
        {kicker ? (
          <p className="fx-kicker">
            {icon ? <span aria-hidden="true">{icon}</span> : <span aria-hidden="true">♛</span>}
            {kicker}
          </p>
        ) : null}
        <h1 className="fx-title mt-3 text-3xl sm:text-5xl">{title}</h1>
        {sub ? <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">{sub}</p> : null}
        {children ? <div className="mt-5">{children}</div> : null}
      </div>
    </header>
  );
}
