'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { hasPlayed } from '@/lib/play-signal';
import { useEffect, useState } from 'react';
import type { Lang } from '@/lib/i18n';
import { useFloatingActive } from './FloatingSlot';

const DISMISS_KEY = 'fortress_channel_prompt_dismissed_at';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Shown to a signed-in member who has neither a Telegram link nor a push
 * subscription: the evening reminder cannot reach them yet. Dismissible for a
 * week, so it asks once and then gets out of the way.
 */
export function ChannelPrompt({ lang, telegram, push }: { lang: Lang; telegram: boolean; push: boolean }) {
  const [show, setShow] = useState(false);
  // One ask at a time: while a bottom card (install or notifications) holds the
  // floating slot, this in-flow card stays away instead of stacking with it.
  const floatingActive = useFloatingActive();
  const path = usePathname();

  useEffect(() => {
    if (telegram || push) {
      setShow(false);
      return;
    }
    // A first session is for meeting the platform, not for setup chores: the
    // reminder ask waits until the member has actually played a round.
    if (!hasPlayed()) {
      setShow(false);
      return;
    }
    try {
      const at = Number(window.localStorage.getItem(DISMISS_KEY) || '0');
      if (at && Date.now() - at < WEEK_MS) return;
    } catch {
      /* private mode */
    }
    setShow(true);
  }, [telegram, push]);

  // The sign-up page has exactly one job.
  if (path?.startsWith('/register') || path?.startsWith('/login')) return null;
  if (!show || telegram || push || floatingActive) return null;

  const ar = lang === 'ar';

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
    setShow(false);
  }

  return (
    <div className="mb-4 rounded-2xl border border-gold-500/30 bg-gold-500/[0.06] p-4">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-500/15 text-base" aria-hidden>
          🔔
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-gold-100">
            {ar ? 'التذكير اليومي مش هيوصلك' : 'The daily reminder cannot reach you'}
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-white/60">
            {ar
              ? 'اربط تليجرام أو فعّل الإشعارات، وهنبعتلك تذكير بمكافأتك اليومية بدل ما تفوتك.'
              : 'Link Telegram or turn on notifications and we will remind you about your daily reward.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/settings#telegram" className="btn-luxe h-8 px-3 text-[11px]">
              {ar ? 'اربط تليجرام' : 'Link Telegram'}
            </Link>
            <Link href="/settings#reminder" className="btn-ghost h-8 px-3 text-[11px]">
              {ar ? 'فعّل الإشعارات' : 'Turn on notifications'}
            </Link>
            <button onClick={dismiss} className="btn-ghost h-8 px-3 text-[11px] text-white/50">
              {ar ? 'لاحقًا' : 'Later'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
