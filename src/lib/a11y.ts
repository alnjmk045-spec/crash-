/**
 * Accessibility preferences the member controls from الإعدادات.
 *
 * Stored on the device (localStorage) rather than the account, so it works
 * before sign-in and never needs a migration. The attributes it sets on <html>
 * are read by rules at the end of globals.css.
 */

export type A11yPrefs = {
  /** Stop decorative animation and transitions even when the device does not ask. */
  reduceMotion: boolean;
  /** Keep buttons and links at least 44px tall, the smallest comfortable touch size. */
  largeTargets: boolean;
};

export const DEFAULT_A11Y: A11yPrefs = { reduceMotion: false, largeTargets: false };

export const A11Y_STORAGE_KEY = 'fortress.a11y';

/** Tolerant read: anything unexpected falls back to the default. */
export function parseA11yPrefs(raw: string | null | undefined): A11yPrefs {
  if (!raw) return { ...DEFAULT_A11Y };
  try {
    const parsed = JSON.parse(raw) as Partial<A11yPrefs> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_A11Y };
    return {
      reduceMotion: parsed.reduceMotion === true,
      largeTargets: parsed.largeTargets === true
    };
  } catch {
    return { ...DEFAULT_A11Y };
  }
}

export function serializeA11yPrefs(prefs: A11yPrefs): string {
  return JSON.stringify({ reduceMotion: prefs.reduceMotion === true, largeTargets: prefs.largeTargets === true });
}

export function toggleA11yPrefs(prefs: A11yPrefs, key: keyof A11yPrefs): A11yPrefs {
  return { ...prefs, [key]: !prefs[key] };
}

type DatasetRoot = { dataset: Record<string, string | undefined> } | null | undefined;

/** Writes the flags the stylesheet looks for. Safe to call on the server (no-op). */
export function applyA11yPrefs(prefs: A11yPrefs, root: DatasetRoot): void {
  if (!root || !root.dataset) return;
  if (prefs.reduceMotion) root.dataset.a11yMotion = 'reduced';
  else delete root.dataset.a11yMotion;
  if (prefs.largeTargets) root.dataset.a11yTaps = 'large';
  else delete root.dataset.a11yTaps;
}

export function isDefaultA11y(prefs: A11yPrefs): boolean {
  return prefs.reduceMotion === DEFAULT_A11Y.reduceMotion && prefs.largeTargets === DEFAULT_A11Y.largeTargets;
}
