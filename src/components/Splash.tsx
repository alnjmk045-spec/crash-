'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * FORTRESS launch splash.
 *
 * Mirrors the feel of a 1xbet-style loading screen: the brand mark assembles,
 * a gold progress rail fills, and the pace is tuned to the connection the
 * device actually reports (slow 2G crawls, 4G snaps). It only runs once per
 * browser session so in-app navigation stays instant.
 */
export default function Splash() {
  const [visible, setVisible] = useState(false);
  const [pct, setPct] = useState(0);
  const [phase, setPhase] = useState<'connect' | 'assets' | 'ready'>('connect');
  const [leaving, setLeaving] = useState(false);
  const raf = useRef<number>(0);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('fortress_splash_seen') === '1';
    } catch {
      /* private mode */
    }
    if (seen) return;

    setVisible(true);

    const conn = (navigator as unknown as { connection?: { effectiveType?: string; downlink?: number } })
      .connection;
    const type = conn?.effectiveType || '4g';
    const downlink = conn?.downlink ?? 10;
    // Estimated milliseconds for the "connection" phase.
    // Short on purpose: a first visit should reach the page in well under a second
    // of brand animation. Slow links still get a shorter beat, never a long wait.
    const budget = type === 'slow-2g' || type === '2g' ? 900 : type === '3g' ? 650 : downlink < 3 ? 550 : 400;

    const start = performance.now();
    let assetsDone = false;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      setPhase('ready');
      setPct(100);
      try {
        sessionStorage.setItem('fortress_splash_seen', '1');
      } catch {
        /* ignore */
      }
      window.setTimeout(() => setLeaving(true), 320);
      window.setTimeout(() => setVisible(false), 900);
    };

    const tick = (now: number) => {
      const elapsed = now - start;
      const timeRatio = Math.min(1, elapsed / budget);
      // Ease-out so it feels responsive early and settles near the end.
      const eased = 1 - Math.pow(1 - timeRatio, 2.2);
      const cap = assetsDone ? 100 : 92;
      const next = Math.min(cap, eased * 100);
      setPct(next);
      setPhase(next < 55 ? 'connect' : 'assets');

      if (assetsDone && next >= 99.4) {
        finish();
        return;
      }
      if (!assetsDone && elapsed > budget + 2500) {
        // Never trap the user behind a stalled asset.
        finish();
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);

    const onLoad = () => {
      assetsDone = true;
    };
    if (document.readyState === 'complete') {
      window.setTimeout(onLoad, 300);
    } else {
      window.addEventListener('load', onLoad, { once: true });
    }

    // Hard ceiling — the splash can never outstay its welcome.
    const ceiling = window.setTimeout(finish, budget + 3000);

    return () => {
      cancelAnimationFrame(raf.current);
      window.removeEventListener('load', onLoad);
      window.clearTimeout(ceiling);
    };
  }, []);

  if (!visible) return null;

  const label =
    phase === 'ready'
      ? 'جاهز'
      : phase === 'assets'
        ? 'تحميل التجربة…'
        : 'جارٍ الاتصال…';

  return (
    <div
      className={`fortress-splash ${leaving ? 'fortress-splash--out' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="FORTRESS"
    >
      <div className="fortress-splash__glow" />
      <div className="fortress-splash__grid" />

      <div className="fortress-splash__core">
        <div className="fortress-splash__ring">
          <span className="fortress-splash__ring-spin" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/fortress-icon.png" alt="FORTRESS" className="fortress-splash__logo" />
        </div>

        <h1 className="fortress-splash__word">FORTRESS</h1>
        <p className="fortress-splash__tag">شاهد · العب · اربح</p>

        <div className="fortress-splash__bar">
          <span style={{ width: `${pct}%` }} />
        </div>
        <div className="fortress-splash__meta">
          <span>{label}</span>
          <span className="fortress-splash__pct">{Math.round(pct)}%</span>
        </div>
      </div>

      <p className="fortress-splash__foot">V4.0 · GLOBAL GAMING &amp; REWARDS</p>
    </div>
  );
}
