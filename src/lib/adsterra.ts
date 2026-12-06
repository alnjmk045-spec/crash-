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

/**
 * KILL SWITCH — off, and it stays off.
 *
 * The Adsterra units on the live site are not safe inventory. The Popunder unit
 * injected a transparent full-viewport anchor, so a visitor's first tap anywhere
 * (sign up, a club game, the bottom bar) opened third-party gambling tabs, and
 * the Social Bar unit loaded scripts from two unrelated hosts on every page.
 * That is not an advertisement: it is a hijacked tap, and it is the owner's
 * brand on the tab it opens.
 *
 * No Adsterra unit loads again until a replacement format is vetted: it renders
 * inside its own slot, opens nothing on a tap the visitor did not make, and can
 * be inspected before it ships. The env var no longer turns it back on — that is
 * deliberate, so a config change cannot re-break the site.
 */
const ADSTERRA_KILL_SWITCH = true;

export const ADSTERRA_ENABLED =
  !ADSTERRA_KILL_SWITCH && clean(process.env.NEXT_PUBLIC_ADSTERRA_ENABLED).toLowerCase() === 'true';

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

/**
 * The Native Banner is the one Adsterra format allowed back, and only inside a
 * sandboxed iframe (see AdsterraNativeBanner): the unit can draw and handle taps
 * on itself and nothing else. It cannot reach the page, cover a control, or open
 * a tab from a tap outside its own box. The kill switch above still blocks the
 * popunder, the social bar and the smartlink.
 */
export const ADSTERRA_NATIVE_IN_SLOT = true;

const NATIVE_HOST_OK = /^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9/_-]+$/i;
const NATIVE_ID_OK = /^container-[a-f0-9]{16,64}$/i;

export function nativeBannerReady(): boolean {
  return (
    ADSTERRA_NATIVE_IN_SLOT &&
    adsterraAllowed() &&
    NATIVE_HOST_OK.test(normalizeAdsterraSrc(ADSTERRA_NATIVE_SRC)) &&
    NATIVE_ID_OK.test(ADSTERRA_NATIVE_ID)
  );
}

export function smartlinkReady(): boolean {
  return adsterraReady() && /^https:\/\/[\w.-]+\//.test(ADSTERRA_SMARTLINK_URL);
}
