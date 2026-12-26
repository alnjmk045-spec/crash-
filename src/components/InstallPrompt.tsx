'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useFloatingSlot } from './FloatingSlot';
import { hasPlayed } from '@/lib/play-signal';

const DISMISS_KEY = 'fortress_install_dismissed';
const DISMISS_MS = 7 * 24 * 60 * 60 * 1000;

/** The stored value is the dismissal time. The old permanent flag ('1') counts as dismissed now. */
function recentlyDismissed(): boolean {
  const raw = localStorage.getItem(DISMISS_KEY);
  if (!raw) return false;
  let at = Number(raw);
  if (!Number.isFinite(at) || at < 1e12) {
    at = Date.now();
    localStorage.setItem(DISMISS_KEY, String(at));
  }
  return Date.now() - at < DISMISS_MS;
}

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };

/**
 * Install prompt for the web app.
 *
 * It only appears when the browser itself offers an install (the
 * `beforeinstallprompt` event), so it is never a button that cannot work: if the
 * browser will not install, the prompt never renders. Hidden when the app is
 * already running standalone, when the visitor dismissed it, and on /download,
 * which carries its own install instructions.
 */
export function InstallPrompt() {
  const path = usePathname();
  const [event, setEvent] = useState<PromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  // Held back until the visitor has scrolled: on a phone the card lands exactly on
  // top of the home stat cards, and the first screen is not the place to cover them.
  const [scrolled, setScrolled] = useState(false);
  // A brand-new account should meet the games, not an install card.
  const [played, setPlayed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return;
    if (recentlyDismissed()) return;
    setPlayed(hasPlayed());

    function onPrompt(e: Event) {
      e.preventDefault();
      setEvent(e as PromptEvent);
      setVisible(true);
    }
    window.addEventListener('beforeinstallprompt', onPrompt);
    const onScroll = () => {
      if (window.scrollY > 320) setScrolled(true);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Never over the admin consoles: the banner floats above tables and config rows there.
  const isAdmin = path.startsWith('/admin');
  const wants = Boolean(visible && event && scrolled && played) && path !== '/download' && !isAdmin;
  const slot = useFloatingSlot('install', 40, wants);
  if (!wants || !slot || !event) return null;

  return (
    // In the flow. A floating install card sat over the club table, the register
    // country row and the rules panel; a bar at the top of the page covers
    // nothing.
    <div
      role="status"
      className="mb-4 flex w-full flex-wrap items-center gap-3 rounded-xl border border-gold-500/30 bg-gold-500/[0.06] px-3 py-2"
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">ثبّت FORTRESS على جهازك</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-white/50">
            أيقونة على الشاشة، ويفتح أسرع من المتصفح.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(DISMISS_KEY, String(Date.now()));
              setVisible(false);
            }}
            className="btn btn-ghost h-8 px-2 text-[11px]"
          >
            بعدين
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                await event.prompt();
                const choice = await event.userChoice;
                if (choice?.outcome === 'accepted') localStorage.setItem(DISMISS_KEY, String(Date.now()));
              } catch {
                /* the browser withdrew the prompt; nothing to do */
              }
              setVisible(false);
            }}
            className="btn btn-gold h-8 px-3 text-[11px]"
          >
            ثبّت
          </button>
        </div>
      </div>
    </div>
  );
}
