'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

/**
 * "Start here" card for a brand-new member: the four things that turn a signup
 * into a habit. Dismissed once and remembered per browser.
 */
const STEPS = [
  {
    href: '/rewards',
    icon: '🎁',
    titleAr: 'استلم مكافأتك اليومية',
    titleEn: 'Claim your daily reward',
    bodyAr: 'نقاط كل يوم من غير ما تعمل حاجة — وكل ما ترجع تكسب أكتر.',
    bodyEn: 'Points every day without doing anything, and the more you come back the more you earn.'
  },
  {
    href: '/games',
    icon: '🎮',
    titleAr: 'العب لعبة واكسب نقاط',
    titleEn: 'Play a game and earn points',
    bodyAr: 'تحديات سريعة من غير أي فلوس، النقاط بتتحول لمكافآت.',
    bodyEn: 'Quick challenges with no money involved, and the points turn into rewards.'
  },
  {
    href: '/shorts',
    icon: '🎬',
    titleAr: 'اتفرج على شورتس واكسب',
    titleEn: 'Watch shorts and earn',
    bodyAr: 'كل فيديو تكمله بيضيف نقاط لرصيدك.',
    bodyEn: 'Every video you finish adds points to your balance.'
  },
  {
    href: '/download',
    icon: '📱',
    titleAr: 'حمّل التطبيق',
    titleEn: 'Download the app',
    bodyAr: 'أسرع من المتصفح، وتوصلك إشعارات المكافآت.',
    bodyEn: 'Faster than the browser, and reward notifications reach you.'
  }
];

export default function StartHere() {
  const [show, setShow] = useState(false);
  // The card is our copy, so it follows the page language like the shell does.
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const ar = lang === 'ar';


  useEffect(() => {
    try {
      setShow(localStorage.getItem('fortress_start_here') !== 'done');
    } catch {
      setShow(true);
    }
    const m = document.cookie.match(/fortress_lang=(ar|en)/);
    setLang(m?.[1] === 'en' ? 'en' : 'ar');
  }, []);

  function dismiss() {
    setShow(false);
    try {
      localStorage.setItem('fortress_start_here', 'done');
    } catch {
      /* private mode */
    }
  }

  if (!show) return null;

  return (
    <section className="luxe-flat relative p-5 sm:p-6" aria-label={ar ? 'ابدأ من هنا' : 'Start here'}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{ar ? 'ابدأ من هنا' : 'Start here'}</p>
          <h2 className="font-display mt-2 text-lg font-bold text-white sm:text-xl">
            {ar ? 'أهلاً بيك 👋 أول 4 خطوات في فورتريس' : 'Welcome 👋 your first 4 steps in FORTRESS'}
          </h2>
        </div>
        <button type="button" onClick={dismiss} className="shrink-0 text-[11px] font-semibold text-white/40 hover:text-white/70">
          {ar ? 'إخفاء' : 'Hide'}
        </button>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {STEPS.map((s, i) => (
          <Link
            key={s.href}
            href={s.href}
            onClick={dismiss}
            className="group flex items-start gap-3 rounded-xl border border-white/[0.07] bg-ink-900/60 p-3 transition hover:border-gold-500/40 hover:bg-gold-500/[0.06]"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-gold-500/20 bg-gold-500/[0.08] text-base">
              {s.icon}
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-white group-hover:text-gold-200">
                {i + 1}. {ar ? s.titleAr : s.titleEn}
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-white/45">{ar ? s.bodyAr : s.bodyEn}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
