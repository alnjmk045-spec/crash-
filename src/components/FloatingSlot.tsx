'use client';

import { useEffect, useState } from 'react';

/**
 * One floating prompt at a time.
 *
 * Every bottom-anchored prompt (update, install, notifications) asks for a slot
 * before it renders. The highest priority wins and the others stay unmounted, so
 * two cards can never stack on top of each other or over page content. While a
 * slot is taken the page reserves room at the bottom through --float-space.
 */

type Slot = { key: string; priority: number };

const active = new Map<string, number>();
const listeners = new Set<() => void>();

function topKey(): string | null {
  let best: Slot | null = null;
  for (const [key, priority] of active) {
    if (!best || priority > best.priority) best = { key, priority };
  }
  return best ? best.key : null;
}

function publish() {
  for (const l of listeners) l();
  if (typeof document !== 'undefined') {
    if (active.size > 0) document.documentElement.style.setProperty('--float-space', '9.5rem');
    else document.documentElement.style.removeProperty('--float-space');
  }
}

export function useFloatingSlot(key: string, priority: number, wants: boolean): boolean {
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    const check = () => setGranted(topKey() === key);
    if (!wants) {
      active.delete(key);
      publish();
      check();
      return () => undefined;
    }
    active.set(key, priority);
    publish();
    check();
    listeners.add(check);
    return () => {
      listeners.delete(check);
      active.delete(key);
      publish();
    };
  }, [key, priority, wants]);

  return granted && wants;
}

/** True while any floating prompt holds a slot (used to keep the assistant out of its way on phones). */
export function useFloatingActive(): boolean {
  const [any, setAny] = useState(false);
  useEffect(() => {
    const check = () => setAny(active.size > 0);
    check();
    listeners.add(check);
    return () => {
      listeners.delete(check);
    };
  }, []);
  return any;
}
