/**
 * Which ad network is allowed to monetise the site.
 *
 *   NEXT_PUBLIC_AD_MODE = adsense | adsterra | both   (default: both)
 *
 * AdSense forbids pairing its units with aggressive formats such as pop-unders
 * or floating social bars — doing so is a fast route to an account suspension.
 * Setting the mode to `adsterra` makes every AdSense unit render nothing, so
 * only one network is ever live at a time.
 */

export type AdMode = 'adsense' | 'adsterra' | 'both';

function parseMode(raw: string | undefined): AdMode {
  const v = (raw || '').trim().toLowerCase();
  if (v === 'adsense' || v === 'adsterra' || v === 'both') return v;
  return 'both';
}

export const AD_MODE: AdMode = parseMode(process.env.NEXT_PUBLIC_AD_MODE);

export function adsenseAllowed(): boolean {
  return AD_MODE !== 'adsterra';
}

export function adsterraAllowed(): boolean {
  return AD_MODE !== 'adsense';
}
