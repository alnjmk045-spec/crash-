/**
 * Layout helpers for number runs that must keep their order inside right-to-left text.
 * A slash is a neutral character, so without isolation Arabic reorders "0 / 1" into "1 / 0".
 */
export function Isolate({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className={className}>
      {children}
    </span>
  );
}

/** An "n / m" pair that keeps its order inside right-to-left layout. */
export function Ratio({
  a,
  b,
  className
}: {
  a: number | string;
  b: number | string;
  className?: string;
}) {
  return (
    <Isolate className={className}>
      {a} / {b}
    </Isolate>
  );
}
