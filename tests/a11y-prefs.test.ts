import { describe, expect, it } from 'vitest';
import {
  A11Y_STORAGE_KEY,
  DEFAULT_A11Y,
  applyA11yPrefs,
  isDefaultA11y,
  parseA11yPrefs,
  serializeA11yPrefs,
  toggleA11yPrefs
} from '../src/lib/a11y';

describe('accessibility preferences', () => {
  it('starts from the default when nothing is saved', () => {
    expect(parseA11yPrefs(null)).toEqual(DEFAULT_A11Y);
    expect(isDefaultA11y(DEFAULT_A11Y)).toBe(true);
  });

  it('ignores junk instead of throwing', () => {
    expect(parseA11yPrefs('not json')).toEqual(DEFAULT_A11Y);
    expect(parseA11yPrefs('null')).toEqual(DEFAULT_A11Y);
    expect(parseA11yPrefs('{"reduceMotion":"yes","largeTargets":1}')).toEqual(DEFAULT_A11Y);
  });

  it('round-trips saved preferences', () => {
    const prefs = { reduceMotion: true, largeTargets: false };
    expect(parseA11yPrefs(serializeA11yPrefs(prefs))).toEqual(prefs);
    expect(isDefaultA11y(prefs)).toBe(false);
  });

  it('toggles one flag at a time without touching the other', () => {
    const once = toggleA11yPrefs(DEFAULT_A11Y, 'reduceMotion');
    expect(once).toEqual({ reduceMotion: true, largeTargets: false });
    expect(toggleA11yPrefs(once, 'largeTargets')).toEqual({ reduceMotion: true, largeTargets: true });
    expect(toggleA11yPrefs(once, 'reduceMotion')).toEqual(DEFAULT_A11Y);
  });

  it('writes and clears the html attributes the stylesheet reads', () => {
    const root = { dataset: {} as Record<string, string> };
    applyA11yPrefs({ reduceMotion: true, largeTargets: true }, root);
    expect(root.dataset).toEqual({ a11yMotion: 'reduced', a11yTaps: 'large' });
    applyA11yPrefs(DEFAULT_A11Y, root);
    expect(root.dataset).toEqual({});
    expect(() => applyA11yPrefs(DEFAULT_A11Y, null)).not.toThrow();
  });

  it('keeps a stable storage key', () => {
    expect(A11Y_STORAGE_KEY).toBe('fortress.a11y');
  });
});
