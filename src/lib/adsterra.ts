/**
 * Adsterra configuration.
 *
 * Every value comes from an environment variable, so the same build works on
 * preview deployments and in production, and the network can be switched off
 * without touching code.
 *
 *   NEXT_PUBLIC_ADSTERRA_ENABLED        "true" to activate the network
 *   NEXT_PUBLIC_ADSTERRA_POPUNDER_SRC   invoke.js URL of the Popunder unit
 *   NEXT_PUBLIC_ADSTERRA_SOCIALBAR_SRC  invoke.js URL of the Social Bar unit
 *   NEXT_PUBLIC_ADSTERRA_NATIVE_SRC     invoke.js URL of the Native Banner unit
 *   NEXT_PUBLIC_ADSTERRA_NATIVE_ID      container id printed by Adsterra
 *   NEXT_PUBLIC_ADSTERRA_SMARTLINK_URL  direct/smart link used by offer buttons
 *
 * Adsterra hands these out under *Websites → Ad Units → GET CODE*. The script
 * URLs are public (they are served to every visitor), so they are safe to keep
 * in NEXT_PUBLIC_* variables.
 */

import { adsterraAllowed } from './admode';

const clean = (v: string | undefined) => (v || '').trim();

export const ADSTERRA_ENABLED = clean(process.env.NEXT_PUBLIC_ADSTERRA_ENABLED).toLowerCase() === 'true';

export const ADSTERRA_POPUNDER_SRC = clean(process.env.NEXT_PUBLIC_ADSTERRA_POPUNDER_SRC);
export const ADSTERRA_SOCIALBAR_SRC = clean(process.env.NEXT_PUBLIC_ADSTERRA_SOCIALBAR_SRC);
export const ADSTERRA_NATIVE_SRC = clean(process.env.NEXT_PUBLIC_ADSTERRA_NATIVE_SRC);
export const ADSTERRA_NATIVE_ID = clean(process.env.NEXT_PUBLIC_ADSTERRA_NATIVE_ID);
export const ADSTERRA_SMARTLINK_URL = clean(process.env.NEXT_PUBLIC_ADSTERRA_SMARTLINK_URL);

/** Normalises a protocol-relative Adsterra URL (`//pl123...`) to https. */
export function normalizeAdsterraSrc(src: string): string {
  const s = clean(src);
  if (!s) return '';
  if (s.startsWith('//')) return `https:${s}`;
  if (s.startsWith('http://')) return s.replace('http://', 'https://');
  return s;
}

/** True when the network is enabled *and* at least one unit is configured. */
export function adsterraReady(): boolean {
  if (!ADSTERRA_ENABLED || !adsterraAllowed()) return false;
  return Boolean(
    ADSTERRA_POPUNDER_SRC || ADSTERRA_SOCIALBAR_SRC || ADSTERRA_NATIVE_SRC || ADSTERRA_SMARTLINK_URL
  );
}

export function popunderReady(): boolean {
  return adsterraReady() && Boolean(normalizeAdsterraSrc(ADSTERRA_POPUNDER_SRC));
}

export function socialBarReady(): boolean {
  return adsterraReady() && Boolean(normalizeAdsterraSrc(ADSTERRA_SOCIALBAR_SRC));
}

export function nativeBannerReady(): boolean {
  return adsterraReady() && Boolean(normalizeAdsterraSrc(ADSTERRA_NATIVE_SRC));
}

export function smartlinkReady(): boolean {
  return adsterraReady() && /^https:\/\/[\w.-]+\//.test(ADSTERRA_SMARTLINK_URL);
}
