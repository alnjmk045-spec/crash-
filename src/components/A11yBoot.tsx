'use client';

import { useEffect } from 'react';
import { A11Y_STORAGE_KEY, applyA11yPrefs, parseA11yPrefs } from '@/lib/a11y';

/** Applies the saved accessibility preferences on every page load. */
export default function A11yBoot() {
  useEffect(() => {
    applyA11yPrefs(parseA11yPrefs(window.localStorage.getItem(A11Y_STORAGE_KEY)), document.documentElement);
  }, []);
  return null;
}
