'use client';

/**
 * Local watch history.
 *
 * The server already knows what a signed-in viewer has watched (ViewEvent), but
 * guests have no row to look at and signed-in viewers still need the clip to
 * disappear the instant they swipe past it. This module keeps a small,
 * device-local mirror of both cases.
 *
 * It is deliberately tiny and failure-tolerant: private-mode browsers and
 * disabled storage simply get an empty history instead of an exception.
 */

const KEY = 'fortress:watched:v1';
const LIMIT = 400;

function safeParse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

/** Most-recent-first list of watched video ids on this device. */
export function getWatched(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    return safeParse(window.localStorage.getItem(KEY));
  } catch {
    return [];
  }
}

export function hasWatched(id: string): boolean {
  return getWatched().includes(id);
}

/** Remember a clip as watched. Newest first, capped so storage stays small. */
export function markWatched(id: string): void {
  if (typeof window === 'undefined' || !id) return;
  try {
    const current = getWatched().filter((v) => v !== id);
    current.unshift(id);
    window.localStorage.setItem(KEY, JSON.stringify(current.slice(0, LIMIT)));
  } catch {
    /* storage unavailable — the server-side filter still applies */
  }
}

export function markManyWatched(ids: string[]): void {
  for (const id of ids) markWatched(id);
}

export function clearWatched(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** How many clips this device has already seen. */
export function watchedCount(): number {
  return getWatched().length;
}
