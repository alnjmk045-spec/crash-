'use client';

import { useEffect, useState } from 'react';
import { ToggleRow } from './ToggleRow';
import {
  A11Y_STORAGE_KEY,
  DEFAULT_A11Y,
  applyA11yPrefs,
  parseA11yPrefs,
  serializeA11yPrefs,
  type A11yPrefs
} from '@/lib/a11y';
import { t, type Lang } from '@/lib/account-settings';

/**
 * Display preferences live on the device (localStorage), so they work before
 * sign-in and need no migration. They set the flags globals.css already reads.
 */
export function DisplayForm({ lang }: { lang: Lang }) {
  const [prefs, setPrefs] = useState<A11yPrefs>(DEFAULT_A11Y);
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const stored = parseA11yPrefs(window.localStorage.getItem(A11Y_STORAGE_KEY));
    setPrefs(stored);
    applyA11yPrefs(stored, document.documentElement);
    setReady(true);
  }, []);

  function update(key: keyof A11yPrefs, next: boolean) {
    const updated = { ...prefs, [key]: next };
    setPrefs(updated);
    window.localStorage.setItem(A11Y_STORAGE_KEY, serializeA11yPrefs(updated));
    applyA11yPrefs(updated, document.documentElement);
    setMsg(t(lang, 'تم الحفظ على الجهاز ده.', 'Saved on this device.'));
  }

  if (!ready) return <div className="skeleton h-32 w-full" />;

  return (
    <div className="space-y-4">
      <div className="panel p-5">
        <ToggleRow
          title={t(lang, 'تقليل الحركة', 'Reduce motion')}
          hint={t(lang, 'بيوقف الأنيميشن والانتقالات الزخرفية.', 'Stops decorative animation and transitions.')}
          checked={prefs.reduceMotion}
          onChange={(v) => update('reduceMotion', v)}
        />
        <ToggleRow
          title={t(lang, 'أزرار أكبر', 'Larger touch targets')}
          hint={t(lang, 'كل الأزرار والروابط بتكبر لـ 44 بكسل على الأقل.', 'Every button and link grows to at least 44px.')}
          checked={prefs.largeTargets}
          onChange={(v) => update('largeTargets', v)}
        />
      </div>
      <p className="text-[11px] text-white/40">
        {t(
          lang,
          'إعدادات العرض محفوظة على الجهاز ده بس، مش على الحساب.',
          'Display preferences are stored on this device only, not on your account.'
        )}
      </p>
      <div aria-live="polite" className="text-xs">
        {msg ? <p className="text-emerald-300">{msg}</p> : null}
      </div>
    </div>
  );
}
