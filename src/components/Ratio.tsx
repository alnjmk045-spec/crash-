/**
 * An "n / m" pair that keeps its order inside right-to-left layout.
 * Without the isolation the slash is neutral, so Arabic reorders 0 / 1 into 1 / 0.
 */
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
    <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className={className}>
      {a} / {b}
    </span>
  );
}
