'use client';

import { useEffect, useState } from 'react';
import {
  A11Y_STORAGE_KEY,
  DEFAULT_A11Y,
  applyA11yPrefs,
  parseA11yPrefs,
  serializeA11yPrefs,
  toggleA11yPrefs,
  type A11yPrefs
} from '@/lib/a11y';

const ROWS: { key: keyof A11yPrefs; title: string; hint: string }[] = [
  {
    key: 'reduceMotion',
    title: 'تقليل الحركة',
    hint: 'إيقاف الحركات والانتقالات الزخرفية. مفيد للهواتف الأبطأ أو لمن يفضّل واجهة ساكنة.'
  },
  {
    key: 'largeTargets',
    title: 'أزرار أكبر',
    hint: 'أقل ارتفاع للمس 44 بكسل، أسهل في الاستخدام بإصبع واحد.'
  }
];

export function AccessibilityCard() {
  const [prefs, setPrefs] = useState<A11yPrefs>(DEFAULT_A11Y);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = parseA11yPrefs(window.localStorage.getItem(A11Y_STORAGE_KEY));
    setPrefs(saved);
    applyA11yPrefs(saved, document.documentElement);
    setReady(true);
  }, []);

  function change(key: keyof A11yPrefs) {
    const next = toggleA11yPrefs(prefs, key);
    setPrefs(next);
    window.localStorage.setItem(A11Y_STORAGE_KEY, serializeA11yPrefs(next));
    applyA11yPrefs(next, document.documentElement);
  }

  return (
    <div className="panel p-4">
      <h3 className="mb-1 text-sm font-bold text-gold-300">إمكانية الوصول</h3>
      <p className="muted mb-3 text-[11px]">تُحفظ على هذا الجهاز فقط، وتعمل قبل تسجيل الدخول أيضاً.</p>
      <div className="space-y-2">
        {ROWS.map((row) => {
          const on = prefs[row.key];
          return (
            <button
              key={row.key}
              type="button"
              role="switch"
              aria-checked={on}
              disabled={!ready}
              onClick={() => change(row.key)}
              className="flex w-full items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-right transition hover:border-gold-500/30 disabled:opacity-60"
            >
              <span className="min-w-0">
                <span className="block text-sm text-white/85">{row.title}</span>
                <span className="muted mt-0.5 block text-[11px] leading-relaxed">{row.hint}</span>
              </span>
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition ${
                  on ? 'justify-end border-gold-500/50 bg-gold-500/25' : 'justify-start border-white/15 bg-white/5'
                }`}
              >
                <span className="h-5 w-5 rounded-full bg-white/80 transition" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
