import Link from 'next/link';

/**
 * The casino strip: the numbers a player looks at before anything else.
 * Everything in it is real — the member's own balance when they are signed in,
 * and the platform's lifetime points otherwise. No countdown, no invented prize.
 */
export function CasinoStrip({
  lang,
  balance,
  balanceNote,
  awarded,
  awardedLabel,
  href
}: {
  lang: 'ar' | 'en';
  balance?: string;
  balanceNote?: string;
  awarded: string;
  awardedLabel: string;
  href?: string;
}) {
  const cells = [
    { k: lang === 'ar' ? 'رصيدك' : 'Your balance', v: balance ?? (lang === 'ar' ? 'سجّل دخول' : 'Sign in'), note: balanceNote },
    { k: awardedLabel, v: awarded, note: lang === 'ar' ? 'على المنصة' : 'on the platform' }
  ];
  const inner = (
    <div className="casino-strip">
      <span className="casino-strip__rail" aria-hidden />
      {cells.map((c, i) => (
        <div key={c.k} className="casino-strip__cell" data-first={i === 0}>
          <span className="casino-strip__k">{c.k}</span>
          <span className="casino-strip__v">{c.v}</span>
          {c.note ? <span className="casino-strip__note">{c.note}</span> : null}
        </div>
      ))}
    </div>
  );
  return href ? <Link href={href} className="block">{inner}</Link> : inner;
}
