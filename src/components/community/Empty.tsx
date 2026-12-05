import Link from 'next/link';

/** Local empty state: says what is missing and offers the one real next step. */
export function Empty({ title, hint, cta, href }: { title: string; hint?: string; cta?: string; href?: string }) {
  return (
    <div className="panel p-8 text-center">
      <p className="text-sm text-white/70">{title}</p>
      {hint ? <p className="muted mt-2 text-xs">{hint}</p> : null}
      {cta && href ? (
        <Link href={href} className="btn-outline mt-4 inline-block text-sm">
          {cta}
        </Link>
      ) : null}
    </div>
  );
}
