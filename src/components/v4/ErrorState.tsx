import type { ReactNode } from 'react';

/**
 * FORTRESS V4 error / not-found surface.
 *
 * Server-safe (no hooks) so it can be used by error.tsx, not-found.tsx and any
 * page that needs a full-page state. Bilingual copy, one real action.
 */
export function ErrorState({
  code,
  title,
  description,
  action,
  detail
}: {
  code: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  detail?: string;
}) {
  return (
    <div className="relative isolate mx-auto flex min-h-[62vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-70"
        style={{
          background:
            'radial-gradient(60% 50% at 50% 10%, rgba(212,175,55,0.16), transparent 65%), radial-gradient(40% 40% at 50% 90%, rgba(143,111,31,0.12), transparent 70%)'
        }}
      />
      <span
        aria-hidden="true"
        className="mb-6 grid h-20 w-20 place-items-center rounded-[26px] border border-gold-500/30 bg-gold-500/[0.07] text-gold-200"
        style={{ boxShadow: '0 30px 80px -50px rgba(212,175,55,0.8), inset 0 1px 0 rgba(255,255,255,0.06)' }}
      >
        <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Z" />
          <path d="M12 8v5M12 16.5v.01" />
        </svg>
      </span>
      <p className="v4-display v4-display--gold text-[64px] leading-none sm:text-[88px]">{code}</p>
      <h1 className="v4-title mt-3 text-2xl sm:text-3xl">{title}</h1>
      {description ? <p className="mt-3 max-w-md text-sm leading-relaxed text-white/50">{description}</p> : null}
      {detail ? (
        <p dir="ltr" className="mt-3 max-w-md break-words text-[11px] text-white/25">
          {detail}
        </p>
      ) : null}
      {action ? <div className="mt-7 flex flex-wrap items-center justify-center gap-3">{action}</div> : null}
    </div>
  );
}

export default ErrorState;
