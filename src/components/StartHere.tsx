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
    title: 'استلم مكافأتك اليومية',
    body: 'نقاط كل يوم من غير ما تعمل حاجة — وكل ما ترجع تكسب أكتر.'
  },
  {
    href: '/games',
    icon: '🎮',
    title: 'العب لعبة واكسب نقاط',
    body: 'تحديات سريعة من غير أي فلوس، النقاط بتتحول لمكافآت.'
  },
  {
    href: '/shorts',
    icon: '🎬',
    title: 'اتفرج على شورتس واكسب',
    body: 'كل فيديو تكمله بيضيف نقاط لرصيدك.'
  },
  {
    href: '/download',
    icon: '📱',
    title: 'حمّل التطبيق',
    body: 'أسرع من المتصفح، وتوصلك إشعارات المكافآت.'
  }
];

export default function StartHere() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      setShow(localStorage.getItem('fortress_start_here') !== 'done');
    } catch {
      setShow(true);
    }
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
    <section className="luxe-flat relative p-5 sm:p-6" aria-label="ابدأ من هنا">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">ابدأ من هنا</p>
          <h2 className="font-display mt-2 text-lg font-bold text-white sm:text-xl">
            أهلاً بيك 👋 أول 4 خطوات في فورتريس
          </h2>
        </div>
        <button type="button" onClick={dismiss} className="shrink-0 text-[11px] font-semibold text-white/40 hover:text-white/70">
          إخفاء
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
                {i + 1}. {s.title}
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-white/45">{s.body}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
